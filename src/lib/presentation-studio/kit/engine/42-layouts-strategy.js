/* Layouts for strategy and change: iceberg, curve, bridge, summit, horizons, circles, house, honeycomb, mindmap,
   fishbone, swimlane, modelcanvas, riskmap. Drawings are SVG in a stage that fills the slide, texts are HTML on top, placed in
   percent of the same stage, so every word can be edited and exported. */
const STAGE_W = 1640;
const STAGE_H = 600;
const spot = (x, y, w = STAGE_W, h = STAGE_H) => `left:${((x / w) * 100).toFixed(2)}%;top:${((y / h) * 100).toFixed(2)}%`;
const stageSvg = (inner, w = STAGE_W, h = STAGE_H) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;
const fill = i => `fill:var(--p${(i % 6) + 1})`;
/** Short points of an item, written with | (features). */
const pointsHTML = (item, i, r, cls = 'X-points') => {
  const points = pipes(item.features);
  return points.length ? `<ul class="${cls}">${points.map((point, j) => `<li data-f="items.${i}.features|${j}">${fmt(point)}</li>`).join('')}</ul>` : '';
};

/* iceberg ------------------------------------------------------------------------------------ */
defineLayout('iceberg', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const over = (s.leftitems || []).slice(0, 5);
    const under = (s.rightitems || []).slice(0, 6);
    const list = (key, items, at) => `<ul data-list="${key}">${items.map((item, i) => `<li data-item="${key}.${i}"${r.attrs(r.step ? { at: at, d: 160 + i * 110 } : { at: 0, d: 300 + i * 100 })}>${r.t('span', '', `${key}.${i}.title`, item.title, { ph: L('ph.item') })}</li>`).join('')}</ul>`;
    const below = r.step ? 1 : 0;
    return `<div class="X L-iceberg"><div class="X-bleed" data-wide>${stageSvg('<path class="X-ice-tip" d="M1090 430L1180 270L1250 306L1340 120L1424 262L1476 300L1560 430Z"/><path class="X-ice-face" d="M1340 120L1424 262L1476 300L1560 430H1400Z"/><rect class="X-sea" y="430" width="1920" height="650"/><path class="X-ice-body" d="M960 430H1740L1690 640L1580 860L1420 1040L1280 960L1090 800Z"/><path class="X-ice-deep" d="M1400 430H1740L1690 640L1580 860L1420 1040Z"/>', 1920, 1080)}</div>${r.heading()}<section class="X-over">${r.t('h3', '', 'left', s.left, { at: 0, d: 200, ph: T('Sichtbar', 'Visible') })}${list('leftitems', over, 0)}</section><section class="X-under">${r.t('h3', '', 'right', s.right, { at: below, d: 100, ph: T('Darunter', 'Below') })}</section><section class="X-inside">${list('rightitems', under, below)}</section></div>`;
  },
  sample: () => ({ eyebrow: 'Zusammenarbeit', title: 'Was wir sehen, ist die Spitze.', left: 'Sichtbar', leftitems: [{ title: 'Prozesse' }, { title: 'Werkzeuge' }, { title: 'Termine' }], right: 'Darunter', rightitems: [{ title: 'Erwartungen' }, { title: 'Vertrauen' }, { title: 'Gewohnheiten' }, { title: 'Sorgen' }] }),
});

/* curve -------------------------------------------------------------------------------------- */
const CHANGE = [0.52, 0.34, 0.6, 0.93, 0.62, 0.3, 0.1];
defineLayout('curve', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 7);
    const n = Math.max(items.length, 2);
    const current = Number(s.current) - 1;
    const base = i => {
      const at = (i / (n - 1)) * (CHANGE.length - 1);
      const lo = Math.floor(at);
      return CHANGE[lo] + (CHANGE[Math.min(lo + 1, CHANGE.length - 1)] - CHANGE[lo]) * (at - lo);
    };
    const points = items.map((item, i) => [150 + (i * 1330) / (n - 1), 130 + (r.has(item.y) ? 1 - clamp(numOf(item.y, ctx.lang), 0, 100) / 100 : base(i)) * 330]);
    const line = smoothPath([[0, points[0]?.[1] ?? 300], ...points, [STAGE_W, points.at(-1)?.[1] ?? 100]]);
    const marks = items
      .map((item, i) => {
        const [x, y] = points[i];
        const low = i > 0 && i < n - 1 ? points[i - 1][1] <= y && points[i + 1][1] <= y : y > 330;
        const up = !low && y < 330;
        return `<div class="X-mark${up ? ' is-up' : ''}${i === current ? ' is-current' : ''}" data-item="items.${i}" style="${spot(x, y)};${tintOf(i)}"><i${r.attrs({ ...itemBuild(r, i, 300, 160), fx: 'pop' })}></i><div${r.attrs(itemBuild(r, i, 380, 160))}>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</div></div>`;
      })
      .join('');
    const axes = `${r.t('span', 'X-axis-y', 'yaxis', s.yaxis, { ph: T('Achse', 'Axis') })}${r.t('span', 'X-axis-x', 'xaxis', s.xaxis, { ph: T('Achse', 'Axis') })}`;
    return `<div class="X L-curve">${r.heading()}<div class="X-stage" data-list="items">${stageSvg(`<path class="X-area" d="${line} V${STAGE_H} H0 Z"/><g class="X-line"${r.attrs({ at: 0, d: 200, fx: 'draw' })}><path d="${line}" pathLength="1"/></g>`)}${marks}${axes}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Veränderung', title: 'Das Tal gehört dazu.', yaxis: 'Zuversicht', xaxis: 'Zeit', current: 3, items: [{ title: 'Überraschung' }, { title: 'Ablehnung' }, { title: 'Einsicht' }, { title: 'Ausprobieren' }, { title: 'Alltag' }] }),
});

/* bridge ------------------------------------------------------------------------------------- */
defineLayout('bridge', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 5);
    const n = Math.max(items.length, 1);
    const piers = items
      .map((item, i) => `<li data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 300, 150), style: `${tintOf(i + 1)}` })}>${r.has(item.icon) ? iconAt(item.icon, `items.${i}.icon`) : ''}${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</li>`)
      .join('');
    return `<div class="X L-bridge">${r.heading()}<div class="X-span" data-wide style="--n:${n};--long:${longestWord(items.map(item => item.title))}"><div class="X-bank" data-el="left"${r.attrs({ at: 0, d: 160 })}>${r.t('h3', '', 'left', s.left, { ph: T('Heute', 'Today') })}</div><ol data-list="items">${piers}</ol><div class="X-bank is-goal" data-el="right"${r.attrs({ at: r.step ? n - 1 : 0, d: 420 })}>${r.t('h3', '', 'right', s.right, { ph: T('Ziel', 'Goal') })}</div></div></div>`;
  },
  sample: () => ({ eyebrow: 'Der Übergang', title: 'Drei Pfeiler tragen uns hinüber.', left: 'Heute', right: 'Morgen', items: [{ icon: 'chat', title: 'Zuhören', text: 'Gespräche mit allen Teams' }, { icon: 'tools', title: 'Ausprobieren', text: 'Pilot in zwei Bereichen' }, { icon: 'school', title: 'Befähigen', text: 'Training im Alltag' }] }),
});

/* summit ------------------------------------------------------------------------------------- */
defineLayout('summit', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 7);
    const n = Math.max(items.length, 1);
    const current = Number(s.current) - 1;
    // Camps on the left ridge, from the valley to just below the peak; their names stand in the open air beside it.
    const camp = i => {
      const y = 925 - (i * 485) / Math.max(n - 1, 1);
      return [742 + ((1080 - y) * 768) / 850, y];
    };
    const camps = items
      .map((item, i) => {
        const [x, y] = camp(i);
        return `<div class="X-camp${i === current ? ' is-current' : ''}" data-item="items.${i}" style="${spot(x, y, 1920, 1080)}"><div${r.attrs(itemBuild(r, i, 300, 140))}>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</div><i${r.attrs({ ...itemBuild(r, i, 300, 140), fx: 'pop' })}>${i + 1}</i></div>`;
      })
      .join('');
    const route = items.map((_, i) => camp(i));
    return `<div class="X L-summit"><div class="X-bleed" data-wide data-list="items">${stageSvg(`<path class="X-hill" d="M1240 1080L1690 520L1780 610L1920 450V1080Z"/><path class="X-peak" d="M742 1080L1510 230L1920 760V1080Z"/><path class="X-shade" d="M1510 230L1920 760V1080H1690L1590 760L1640 600Z"/><path class="X-snow" d="M1375 380L1510 230L1624 377L1560 420L1500 372L1440 430Z"/>${route.length > 1 ? `<path class="X-route" d="M${route.map(p => p.map(f1).join(' ')).join('L')}L1510 230"/>` : ''}`, 1920, 1080)}${camps}<div class="X-flag" data-el="result" style="${spot(1510, 230, 1920, 1080)}"><div${r.attrs({ at: r.step ? n - 1 : 0, d: 500 })}><i></i>${r.t('b', '', 'result', s.result, { ph: T('Das Ziel', 'The goal') })}</div></div></div>${r.heading()}</div>`;
  },
  sample: () => ({ eyebrow: 'Unser Weg', title: 'Schritt für Schritt nach oben.', result: 'Angekommen', items: [{ title: 'Auftrag klären' }, { title: 'Team aufstellen' }, { title: 'Lösung entwickeln' }, { title: 'Im Alltag testen' }, { title: 'Übergeben' }] }),
});

/* horizons ----------------------------------------------------------------------------------- */
defineLayout('horizons', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 3);
    const shapes = ['M0 600V400C160 330 300 260 470 260C680 260 760 470 1010 600Z', 'M170 600C420 560 620 150 940 150C1190 150 1310 420 1490 600Z', 'M560 600C940 560 1080 30 1400 20C1510 18 1600 40 1640 60V600Z'];
    const places = [
      [104, 420, 420],
      [792, 214, 380],
      [1232, 112, 340],
    ];
    const areas = [2, 1, 0].filter(i => items[i]).map(i => `<g${r.attrs({ ...itemBuild(r, i, 200, 200), fx: 'fade' })}><path d="${shapes[i]}" style="${fill(i)}"/></g>`).join('');
    const texts = items
      .map((item, i) => {
        const [x, y, w] = places[i];
        return `<div class="X-horizon" data-item="items.${i}" style="${spot(x, y)};width:${((w / STAGE_W) * 100).toFixed(1)}%;color:var(--p${i + 1}-ink)"><div${r.attrs(itemBuild(r, i, 360, 200))}>${r.t('span', '', `items.${i}.date`, item.date, { ph: L('ph.date') })}${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</div></div>`;
      })
      .join('');
    return `<div class="X L-horizons">${r.heading()}<div class="X-stage" data-wide data-list="items">${stageSvg(areas)}${texts}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Drei Horizonte', title: 'Heute sichern, morgen vorbereiten.', items: [{ date: 'Jetzt', title: 'Kern stärken', text: 'Was heute trägt' }, { date: 'Nächstes Jahr', title: 'Neues aufbauen', text: 'Was wächst' }, { date: 'Danach', title: 'Zukunft erkunden', text: 'Was möglich wird' }] }),
});

/* circles ------------------------------------------------------------------------------------ */
defineLayout('circles', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 5);
    const n = Math.max(items.length, 1);
    // Item 1 is the core, the last one the outer ring; every name stands at the top of its own ring.
    const size = i => (n === 1 ? 100 : 34 + (i * 66) / (n - 1));
    const rings = items
      .map((_, i) => i)
      .reverse()
      .map(i => `<div class="X-circle${i ? '' : ' is-core'}" data-item="items.${i}" style="--s:${size(i).toFixed(1)}%;${tintOf(i)}"><div${r.attrs({ ...itemBuild(r, i, 200, 160), fx: 'zoom' })}>${r.t('b', '', `items.${i}.title`, items[i].title, { ph: L('ph.item') })}</div></div>`)
      .join('');
    const list = items
      .map((item, i) => (r.has(item.text) || r.edit ? `<li${r.attrs({ ...itemBuild(r, i, 320, 160), style: `${tintOf(i)}` })}><i></i>${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</li>` : ''))
      .join('');
    return `<div class="X L-circles"><div class="X-side">${r.heading()}${list ? `<ul class="X-keys">${list}</ul>` : ''}</div><div class="X-circles" data-list="items">${rings}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Von innen nach außen', title: 'Es beginnt mit dem Warum.', items: [{ title: 'Warum', text: 'Wofür wir antreten.' }, { title: 'Wie', text: 'Wie wir arbeiten.' }, { title: 'Was', text: 'Was wir anbieten.' }] }),
});

/* house -------------------------------------------------------------------------------------- */
defineLayout('house', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 5);
    const n = Math.max(items.length, 1);
    const pillars = items
      .map((item, i) => `<li data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 300, 130), fx: 'grow', style: `${tintOf(i + 1)}` })}>${r.has(item.icon) ? iconAt(item.icon, `items.${i}.icon`) : ''}${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}${pointsHTML(item, i, r)}</li>`)
      .join('');
    return `<div class="X L-house">${r.heading()}<div class="X-house" style="--n:${n}"><div class="X-roof" data-el="core"${r.attrs({ at: r.step ? n - 1 : 0, d: 420, fx: 'fade' })}>${stageSvg('<path d="M820 0L1640 200H0Z"/>', 1640, 200)}${r.t('b', '', 'core', s.core, { ph: L('ph.core') })}</div><ol data-list="items">${pillars}</ol>${r.has(s.result) || r.edit ? `<div class="X-base" data-el="result"${r.attrs({ at: 0, d: 160 })}>${r.t('b', '', 'result', s.result, { ph: T('Fundament', 'Foundation') })}</div>` : ''}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Strategie', title: 'Ein Dach, drei Säulen.', core: 'Gemeinsam besser arbeiten', items: [{ title: 'Kunden', text: 'Schneller antworten' }, { title: 'Prozesse', text: 'Weniger Umwege' }, { title: 'Menschen', text: 'Mehr Verantwortung' }], result: 'Vertrauen, Klarheit, gute Werkzeuge' }),
});

/* honeycomb ---------------------------------------------------------------------------------- */
defineLayout('honeycomb', {
  tint: true,
  render(s, r) {
    const items = (s.items || []).slice(0, 11);
    const n = items.length;
    const rows = n <= 4 ? [items] : [items.slice(0, Math.ceil(n / 2)), items.slice(Math.ceil(n / 2))];
    let at = -1;
    const cells = rows
      .map(
        row =>
          `<div>${row
            .map(item => {
              at += 1;
              const i = at;
              return `<article data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 180, 90), fx: 'pop', style: `${tintOf(i)}` })}>${r.has(item.icon) ? iconAt(item.icon, `items.${i}.icon`) : ''}${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</article>`;
            })
            .join('')}</div>`,
      )
      .join('');
    return `<div class="X L-honeycomb">${r.heading()}<div class="X-comb r-${rows.length}" style="--n:${Math.max(...rows.map(row => row.length), 1) + (rows.length > 1 && rows[0].length === rows[1].length ? 0.5 : 0)}" data-list="items">${cells}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Unsere Fähigkeiten', title: 'Jede Wabe zählt.', items: [{ icon: 'search', title: 'Analyse' }, { icon: 'chat', title: 'Moderation' }, { icon: 'tools', title: 'Umsetzung' }, { icon: 'school', title: 'Training' }, { icon: 'brain', title: 'KI' }, { icon: 'team', title: 'Teams' }, { icon: 'chart', title: 'Zahlen' }] }),
});

/* mindmap ------------------------------------------------------------------------------------ */
defineLayout('mindmap', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 8);
    const right = Math.ceil(items.length / 2);
    const place = i => {
      const side = i < right ? 1 : -1;
      const count = side > 0 ? right : items.length - right;
      const nth = side > 0 ? i : i - right;
      const y = count < 2 ? 300 : 300 + (nth - (count - 1) / 2) * Math.min(480 / (count - 1), 210);
      return [820 + side * 370, y, side];
    };
    const lines = items
      .map((_, i) => {
        const [x, y, side] = place(i);
        return `<g${r.attrs({ ...itemBuild(r, i, 200, 120), fx: 'draw' })}><path d="M820 300C${820 + side * 250} 300 ${820 + side * 210} ${f1(y)} ${x} ${f1(y)}" pathLength="1" style="stroke:var(--p${(i % 6) + 1})"/></g>`;
      })
      .join('');
    const nodes = items
      .map((item, i) => {
        const [x, y, side] = place(i);
        return `<div class="X-branch${side < 0 ? ' is-left' : ''}" data-item="items.${i}" style="${spot(x, y)};${tintOf(i)}"><div${r.attrs(itemBuild(r, i, 320, 120))}>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${pointsHTML(item, i, r)}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</div></div>`;
      })
      .join('');
    return `<div class="X L-mindmap">${r.heading()}<div class="X-stage" data-list="items">${stageSvg(lines)}<div class="X-core" data-el="core"${r.attrs({ at: 0, d: 80, fx: 'pop' })}>${r.t('b', '', 'core', s.core, { ph: L('ph.core') })}</div>${nodes}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Überblick', title: 'Alles, was dazugehört.', core: 'Neue Zusammenarbeit', items: [{ title: 'Rollen', features: 'Entscheiden | Vertreten' }, { title: 'Termine', features: 'Weniger | Kürzer' }, { title: 'Werkzeuge', features: 'Chat | Board' }, { title: 'Räume', features: 'Fokus | Austausch' }, { title: 'Regeln', features: 'Erreichbarkeit' }, { title: 'Lernen', features: 'Tandem | Training' }] }),
});

/* fishbone ----------------------------------------------------------------------------------- */
defineLayout('fishbone', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 6);
    const pairs = Math.max(Math.ceil(items.length / 2), 1);
    const joint = i => 1130 - (pairs - 1 - Math.floor(i / 2)) * (970 / pairs);
    const bones = items
      .map((_, i) => `<g${r.attrs({ ...itemBuild(r, i, 240, 120), fx: 'draw' })}><path d="M${f1(joint(i))} 300L${f1(joint(i) - 150)} ${i % 2 ? 540 : 60}" pathLength="1" style="stroke:var(--p${(i % 6) + 1})"/></g>`)
      .join('');
    const labels = items
      .map((item, i) => `<div class="X-cause${i % 2 ? ' is-low' : ''}" data-item="items.${i}" style="${spot(joint(i) - 150, i % 2 ? 540 : 60)};--w:${((970 / pairs / STAGE_W) * 100).toFixed(1)}%;${tintOf(i)}"><div${r.attrs(itemBuild(r, i, 360, 120))}>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${pointsHTML(item, i, r)}</div></div>`)
      .join('');
    return `<div class="X L-fishbone">${r.heading()}<div class="X-stage" data-list="items">${stageSvg(`<path class="X-spine" d="M40 300H1290"/><path class="X-tail" d="M0 232L70 300L0 368Z"/>${bones}`)}${labels}<div class="X-head" data-el="core"${r.attrs({ at: 0, d: 160, fx: 'fade' })}>${r.t('b', '', 'core', s.core, { ph: T('Das Problem', 'The problem') })}</div></div></div>`;
  },
  sample: () => ({ eyebrow: 'Ursachen', title: 'Warum es so lange dauert.', core: 'Drei Wochen bis zum Angebot', items: [{ title: 'Menschen', features: 'Vertretung unklar | Wissen bei Einzelnen' }, { title: 'Ablauf', features: 'Vier Freigaben | Doppelte Prüfung' }, { title: 'Technik', features: 'Zwei Systeme | Keine Vorlagen' }, { title: 'Daten', features: 'Preise veraltet | Angaben fehlen' }] }),
});

/* swimlane ----------------------------------------------------------------------------------- */
defineLayout('swimlane', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const titles = laneTitles(s);
    const lanes = Math.max(titles.length, 1);
    const items = (s.items || []).slice(0, 9);
    const n = Math.max(items.length, 1);
    const cell = i => [(i + 0.5) * (1400 / n), (laneOf(items[i], titles) + 0.5) * (STAGE_H / lanes)];
    const half = 1400 / n / 2 - 14;
    const lines = items
      .slice(1)
      .map((_, k) => {
        const [x0, y0] = cell(k);
        const [x1, y1] = cell(k + 1);
        const path = y0 === y1 ? `M${f1(x0 + half)} ${f1(y0)}H${f1(x1 - half - 14)}` : `M${f1(x0)} ${f1(y0)}V${f1(y1)}H${f1(x1 - half - 14)}`;
        return `<g${r.attrs({ ...itemBuild(r, k + 1, 200, 120), fx: 'draw' })}><path d="${path}" pathLength="1"/></g><path class="X-tip" d="M${f1(x1 - half - 16)} ${f1(y1 - 13)}l20 13l-20 13Z"${r.attrs({ ...itemBuild(r, k + 1, 420, 120), fx: 'fade' })}/>`;
      })
      .join('');
    const boxes = items
      .map((item, i) => {
        const [x, y] = cell(i);
        const lane = laneOf(item, titles);
        return `<div class="X-step" data-item="items.${i}" style="${spot(x, y, 1400)};--w:${((half * 2 * 100) / 1400).toFixed(2)}%;${tintOf(lane)}"><div${r.attrs(itemBuild(r, i, 260, 120))}>${r.t('h4', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}</div></div>`;
      })
      .join('');
    return `<div class="X L-swimlane">${r.heading()}<div class="X-swim" style="--n:${lanes}"><div class="X-lane-names">${titles.map((title, i) => `<h3 data-f="columns|${i}" style="${tintOf(i)}">${esc(title)}</h3>`).join('')}</div><div class="X-stage" data-list="items">${stageSvg(lines, 1400)}${boxes}</div></div></div>`;
  },
  sample: () => ({ eyebrow: 'Ablauf', title: 'Wer wann übernimmt.', columns: 'Kunde | Vertrieb | Technik', items: [{ title: 'Anfrage', lane: '1' }, { title: 'Klären', lane: '2' }, { title: 'Prüfen', lane: '3' }, { title: 'Angebot', lane: '2' }, { title: 'Zusage', lane: '1' }] }),
});

/* modelcanvas -------------------------------------------------------------------------------- */
defineLayout('modelcanvas', {
  tint: true,
  render(s, r) {
    const items = (s.items || []).slice(0, 9);
    const cells = items
      .map((item, i) => `<section data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 160, 60), style: `${tintOf(i)}` })}><header>${r.has(item.icon) ? iconAt(item.icon, `items.${i}.icon`) : ''}${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}</header>${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</section>`)
      .join('');
    return `<div class="X L-modelcanvas">${r.heading()}<div class="X-model n-${items.length}" data-list="items">${cells}</div></div>`;
  },
  sample: () => ({ title: 'Das Geschäftsmodell auf einer Seite.', items: ['Partner', 'Aktivitäten', 'Ressourcen', 'Wertangebot', 'Beziehungen', 'Kanäle', 'Kundengruppen', 'Kosten', 'Einnahmen'].map(title => ({ title, text: '- Punkt eins\n- Punkt zwei' })) }),
});

/* riskmap ------------------------------------------------------------------------------------ */
defineLayout('riskmap', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 8);
    const heat = (x, y) => (x * y >= 12 ? 'high' : x * y >= 6 ? 'mid' : 'low');
    const level = value => clamp(Math.round(numOf(value, ctx.lang)) || 1, 1, 5);
    const cells = Array.from({ length: 25 }, (_, k) => `<i class="is-${heat((k % 5) + 1, 5 - Math.floor(k / 5))}"></i>`).join('');
    const seen = new Map();
    const dots = items
      .map((item, i) => {
        const [x, y] = [level(item.x), level(item.y)];
        const key = `${x}-${y}`;
        const nth = seen.get(key) || 0;
        seen.set(key, nth + 1);
        return `<b class="X-risk" style="left:${(x - 0.5) * 20 + (nth ? 6 * nth : 0)}%;top:${(5.5 - y) * 20 - (nth ? 3 * nth : 0)}%"><span${r.attrs({ ...itemBuild(r, i, 300, 120), fx: 'pop' })}>${i + 1}</span></b>`;
      })
      .join('');
    const list = items
      .map((item, i) => `<li data-item="items.${i}" class="is-${heat(level(item.x), level(item.y))}"${r.attrs(itemBuild(r, i, 260, 120))}><i>${i + 1}</i>${r.t('strong', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('span', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</li>`)
      .join('');
    return `<div class="X L-riskmap"><div class="X-side">${r.heading()}<ol class="X-risks" data-list="items">${list}</ol></div><div class="X-heat"><div>${cells}${dots}</div>${r.t('span', 'X-heat-y', 'yaxis', s.yaxis, { ph: T('Auswirkung', 'Impact') })}${r.t('span', 'X-heat-x', 'xaxis', s.xaxis, { ph: T('Wahrscheinlichkeit', 'Likelihood') })}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Risiken', title: 'Zwei Risiken brauchen Aufmerksamkeit.', yaxis: 'Auswirkung', xaxis: 'Wahrscheinlichkeit', items: [{ title: 'Schlüsselpersonen fehlen', text: 'Vertretung bis Mai benennen', x: '4', y: '4' }, { title: 'Schnittstelle verzögert', text: 'Zweiten Weg vorbereiten', x: '3', y: '4' }, { title: 'Schulung zu kurz', text: 'Kurze Videos ergänzen', x: '3', y: '2' }] }),
});
