/* Layouts for pictures and stories: gallery, reveal, chat, words, myths, equation, press. */

/* gallery ------------------------------------------------------------------------------------ */
defineLayout('gallery', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 6);
    const tiles = items
      .map((item, i) => `<figure data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 160, 110), fx: 'zoom', style: `${tintOf(i)}` })}>${r.media(`items.${i}.image`, item.image, { cls: 'X-pic', alt: item.title || '' })}${r.t('figcaption', '', `items.${i}.title`, item.title, { ph: L('ph.caption') })}</figure>`)
      .join('');
    return `<div class="X L-gallery n-${items.length}">${r.heading()}<div class="X-photos" data-list="items">${tiles}</div></div>`;
  },
  sample: () => ({ title: 'Eindrücke vom Workshop.', items: [{ title: 'Ankommen' }, { title: 'Ideen sammeln' }, { title: 'Bauen' }, { title: 'Zeigen' }] }),
});

/* reveal ------------------------------------------------------------------------------------- */
defineLayout('reveal', {
  tint: true,
  render(s, r) {
    const [before, after] = [s.items?.[0] || {}, s.items?.[1] || {}];
    const at = clamp(Number(s.current) || 50, 5, 95);
    const pane = (item, i, cls) => `<div class="X-pane ${cls}" data-item="items.${i}" style="${tintOf(i * 3)}">${r.media(`items.${i}.image`, item.image, { cls: 'X-pic', alt: item.title || '' })}${r.t('strong', '', `items.${i}.title`, item.title, { ph: i ? T('Nachher', 'After') : T('Vorher', 'Before') })}</div>`;
    return `<div class="X L-reveal" data-live="reveal"><div class="X-top">${r.heading()}</div><div class="X-reveal"${r.attrs({ at: 0, d: 220, fx: 'zoom', style: `--v:${at}` })}>${pane(after, 1, 'is-after')}${pane(before, 0, 'is-before')}<button type="button" class="X-handle" data-drag role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${at}" aria-label="${T('Vorher und nachher', 'Before and after')}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5L4 12l5.5 5.5zM14.5 6.5L20 12l-5.5 5.5z"/></svg></i></button></div></div>`;
  },
  sample: () => ({ title: 'Vorher und nachher.', items: [{ title: 'Vorher' }, { title: 'Nachher' }] }),
});
defineLive('reveal', {
  instant: true,
  start: root => ({ v: Number(root.querySelector('.X-reveal').style.getPropertyValue('--v')) || 50 }),
  draw(root, state) {
    root.querySelector('.X-reveal').style.setProperty('--v', state.v.toFixed(1));
    root.querySelector('.X-handle').setAttribute('aria-valuenow', Math.round(state.v));
  },
  drag(handle, at, from, state, root) {
    const box = root.querySelector('.X-reveal').getBoundingClientRect();
    state.v = clamp(((at.clientX - box.left) / box.width) * 100, 0, 100);
    liveDraw(root);
  },
  key(handle, direction, state) {
    state.v = clamp(state.v + direction * 5, 0, 100);
  },
});

/* chat --------------------------------------------------------------------------------------- */
defineLayout('chat', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 6);
    const first = String(items[0]?.name || '').trim().toLowerCase();
    const lines = items
      .map((item, i) => {
        const name = String(item.name || '').trim();
        const own = name ? name.toLowerCase() === first : i % 2 === 0;
        const shows = name && String(items[i - 1]?.name || '').trim() !== name;
        return `<li class="${own ? 'is-own' : ''}" data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 260, 420), fx: 'pop' })}>${shows || r.edit ? r.t('span', '', `items.${i}.name`, name, { ph: T('Name', 'Name') }) : ''}${r.t('p', '', `items.${i}.text`, item.text || item.title, { ph: L('ph.text'), multi: true })}</li>`;
      })
      .join('');
    return `<div class="X L-chat"><div class="X-side">${r.heading()}</div><ol class="X-chat" data-list="items">${lines}</ol></div>`;
  },
  sample: () => ({ eyebrow: 'KI im Alltag', title: 'So fängt ein gutes Gespräch an.', items: [{ name: 'Du', text: 'Fasse das Protokoll in fünf Sätzen zusammen.' }, { name: 'KI', text: 'Gern. Für wen ist die Zusammenfassung gedacht?' }, { name: 'Du', text: 'Für Kolleginnen und Kollegen, die nicht dabei waren.' }] }),
});

/* words -------------------------------------------------------------------------------------- */
defineLayout('words', {
  tint: true,
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 18);
    const values = items.map(item => (r.has(item.value) ? Math.max(numOf(item.value, ctx.lang), 0) : 1));
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const words = items
      .map((item, i) => {
        const share = high === low ? 0.5 : Math.sqrt((values[i] - low) / (high - low));
        return `<span data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 160, 60), fx: 'pop', style: `--f:${(38 + share * 92).toFixed(0)}px;--w:${share > 0.45 ? 800 : 600};${tintOf(i)}` })} class="${share > 0.66 ? 'is-filled' : ''}">${r.t('b', '', `items.${i}.title`, item.title || item.label, { ph: L('ph.item') })}</span>`;
      })
      .join('');
    return `<div class="X L-words">${r.heading()}<div class="X-words" data-list="items">${words}</div>${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'In einem Wort', title: 'Was euch heute wichtig war.', items: [['Klarheit', 9], ['Tempo', 5], ['Vertrauen', 8], ['Pausen', 3], ['Mut', 6], ['Fokus', 7], ['Humor', 4], ['Feedback', 6], ['Ruhe', 3], ['Ziele', 5]].map(([title, value]) => ({ title, value: String(value) })) }),
});

/* myths -------------------------------------------------------------------------------------- */
defineLayout('myths', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 4);
    const rows = items
      .map((item, i) => `<li data-item="items.${i}" style="${tintOf(i)}"><div class="X-myth"${r.attrs(itemBuild(r, i, 200, 160))}>${r.t('h3', '', `items.${i}.title`, item.title, { ph: T('Mythos', 'Myth') })}</div><div class="X-fact"${r.attrs({ ...itemBuild(r, i, 420, 160), fx: 'right' })}>${r.t('p', '', `items.${i}.text`, item.text, { ph: T('Tatsache', 'Fact') })}</div></li>`)
      .join('');
    return `<div class="X L-myths">${r.heading()}<div class="X-ends">${r.t('strong', '', 'left', s.left || T('Mythos', 'Myth'))}${r.t('strong', '', 'right', s.right || T('Tatsächlich', 'In fact'))}</div><ol class="X-myths n-${items.length}" data-list="items">${rows}</ol></div>`;
  },
  sample: () => ({ eyebrow: 'Aufgeräumt', title: 'Drei Mythen über Homeoffice.', left: 'Mythos', right: 'Tatsächlich', items: [{ title: 'Zu Hause arbeitet niemand.', text: 'Fokuszeit gelingt dort oft leichter.' }, { title: 'Teams verlieren sich.', text: 'Feste gemeinsame Tage halten sie zusammen.' }, { title: 'Es braucht mehr Kontrolle.', text: 'Klare Ziele ersetzen Kontrolle.' }] }),
});

/* equation ----------------------------------------------------------------------------------- */
defineLayout('equation', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 4);
    const signs = pipes(s.dots);
    const terms = items
      .map((item, i) => `${i ? `<i class="X-sign" aria-hidden="true"${r.attrs({ ...itemBuild(r, i, 160, 160), fx: 'pop' })}>${esc(signs[i - 1] || '+')}</i>` : ''}<article data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 240, 160), style: `${tintOf(i)}` })}>${r.has(item.icon) ? iconAt(item.icon, `items.${i}.icon`) : ''}${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</article>`)
      .join('');
    return `<div class="X L-equation">${r.heading()}<div class="X-equation" data-list="items" style="--n:${Math.max(items.length, 1)}">${terms}</div><div class="X-result" data-el="result"${r.attrs({ at: r.step ? items.length : 0, d: 300 + items.length * 160 })}><i class="X-sign" aria-hidden="true">=</i>${r.t('b', '', 'result', s.result, { ph: T('Ergebnis', 'Result') })}${r.t('p', '', 'resulttext', s.resulttext, { ph: L('ph.text') })}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Die Formel', title: 'Drei Zutaten, ein Ergebnis.', items: [{ icon: 'target', title: 'Klares Ziel' }, { icon: 'team', title: 'Kleines Team' }, { icon: 'clock', title: 'Kurze Takte' }], result: 'Sichtbarer Fortschritt', resulttext: 'jede zweite Woche' }),
});

/* press -------------------------------------------------------------------------------------- */
defineLayout('press', {
  tint: true,
  render(s, r) {
    const columns = (s.items || []).slice(0, 3);
    return `<div class="X L-press"><article class="X-paper" data-wide data-el="paper"${r.attrs({ at: 0, d: 120, fx: 'zoom' })}><header>${r.t('b', '', 'name', s.name, { ph: T('Name der Zeitung', 'Name of the paper') })}${r.t('span', '', 'date', s.date, { ph: L('ph.date') })}</header><div class="X-front"><div>${r.t('span', 'X-kicker', 'eyebrow', s.eyebrow, { ph: L('ph.eyebrow') })}${r.t('h1', '', 'title', s.title, { ph: L('ph.title') })}${r.t('p', 'X-lead', 'lead', s.lead || s.subtitle, { ph: L('ph.text') })}</div>${r.has(s.image) || r.edit ? `<figure>${r.media('image', s.image, { cls: 'X-pic', alt: s.caption || '' })}${r.t('figcaption', '', 'caption', s.caption, { ph: L('ph.caption') })}</figure>` : ''}</div>${columns.length ? `<div class="X-news" data-list="items">${columns.map((item, i) => `<section data-item="items.${i}">${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</section>`).join('')}</div>` : ''}</article></div>`;
  },
  sample: () => ({ name: 'Morgenblatt', date: 'März 2028', eyebrow: 'Wirtschaft', title: 'Kleiner Betrieb antwortet schneller als alle anderen', lead: 'Was vor zwei Jahren mit einem Workshop begann, spart heute jede Woche Arbeit.', items: [{ title: 'Der Anfang', text: 'Zwei Teams probierten den neuen Ablauf aus.' }, { title: 'Der Wendepunkt', text: 'Nach acht Wochen wollten alle mitmachen.' }, { title: 'Heute', text: 'Anfragen werden am selben Tag beantwortet.' }] }),
});
