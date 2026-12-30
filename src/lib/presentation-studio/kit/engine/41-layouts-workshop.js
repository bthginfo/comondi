/* Layouts for workshops and meetings: timer, poll, stickies, kanban, quiz, wheel, scale. All of them can be used while
   presenting (40-live.js); written as a slide they also stand on their own. */

/** "10:00", "10" or "90 s" in seconds. */
function clockSeconds(value) {
  const text = String(value ?? '').trim();
  const parts = text.split(':').map(part => Number.parseInt(part, 10));
  if (parts.length > 1 && parts.every(n => n >= 0)) return Math.min(parts.reduce((sum, n) => sum * 60 + n, 0), 359999);
  const n = numOf(text, 'de');
  return Math.min(Math.round(/\d\s*(s|sek|sec)/i.test(text) ? n : n * 60) || 300, 359999);
}
const clockText = seconds => {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:${pad(Math.floor((s % 3600) / 60))}` : Math.floor(s / 60)}:${pad(s % 60)}`;
};

/* timer -------------------------------------------------------------------------------------- */
defineLayout('timer', {
  tint: true,
  render(s, r) {
    const items = (s.items || []).slice(0, 5);
    const tasks = items.length
      ? `<ol class="X-tasks" data-list="items">${items.map((item, i) => `<li data-item="items.${i}"${r.attrs(itemBuild(r, i, 260, 110))}>${r.t('strong', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('span', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</li>`).join('')}</ol>`
      : '';
    const time = s.number ?? '10:00';
    return `<div class="X L-timer${items.length ? '' : ' is-alone'}" data-live="timer" data-seconds="${clockSeconds(time)}"${isTruthy(s.sound ?? 'yes') ? '' : ' data-quiet'}><div class="X-side">${r.heading()}${tasks}</div><div class="X-clock" data-el="clock"${r.attrs({ at: 0, d: 200, fx: 'zoom', style: `--f:1` })}><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="X-clock-track" cx="100" cy="100" r="86"/><circle class="X-clock-arc" cx="100" cy="100" r="86" pathLength="1"/></svg><b data-f="number" role="timer">${esc(time)}</b>${liveBar(liveButton('less', 'remove', T('Eine Minute weniger', 'One minute less')), liveButton('toggle', 'play', T('Start und Pause', 'Start and pause'), 'is-main'), liveButton('more', 'add', T('Eine Minute mehr', 'One minute more')), liveButton('reset', 'replay', T('Zurücksetzen', 'Reset')))}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Gruppenarbeit', title: 'Zehn Minuten in Dreiergruppen.', number: '10:00', items: [{ title: 'Sammeln', text: 'Jede Person nennt eine Beobachtung.' }, { title: 'Auswählen', text: 'Einigt euch auf die wichtigste.' }, { title: 'Vorbereiten', text: 'Eine Person stellt sie vor.' }] }),
});
defineLive('timer', {
  start: root => ({ total: Number(root.dataset.seconds), left: Number(root.dataset.seconds), until: 0 }),
  act(what, _, state) {
    const now = Date.now();
    if (state.until) state.left = Math.max(0, (state.until - now) / 1000);
    if (what === 'toggle') {
      if (!state.until && state.left <= 0) state.left = state.total;
      state.until = state.until ? 0 : now + state.left * 1000;
    } else {
      const add = what === 'more' ? 60 : -60;
      state.left = Math.max(10, Math.ceil(state.left) + add);
      state.total = Math.max(state.total, state.left);
      if (state.until) state.until = now + state.left * 1000;
    }
    if (!LIVE.tick) LIVE.tick = setInterval(liveClocks, 200);
  },
  draw(root, state) {
    const left = state.until ? Math.max(0, (state.until - Date.now()) / 1000) : state.left;
    const clock = root.querySelector('.X-clock');
    clock.style.setProperty('--f', (left / Math.max(state.total, 1)).toFixed(4));
    clock.querySelector('b').textContent = clockText(left);
    clock.classList.toggle('is-over', left <= 0);
    clock.classList.toggle('is-running', state.until > 0);
    const button = clock.querySelector('[data-do="toggle"]');
    const name = state.until ? 'pause' : 'play';
    if (button.dataset.now !== name) {
      button.dataset.now = name;
      button.innerHTML = icon(name);
    }
  },
});
/** Runs while any timer runs, also when its slide is not showing. */
function liveClocks() {
  let running = false;
  const root = UI.viewport.querySelector('.kn-slide.is-current [data-live="timer"]');
  for (const [key, state] of LIVE.state) {
    if (!state.until) continue;
    if (state.until <= Date.now()) {
      Object.assign(state, { until: 0, left: 0 });
      if (!UI.viewport.querySelector(`.kn-slide[data-uid="${key}"] [data-quiet]`)) liveChime();
    } else running = true;
  }
  if (root && liveActive(root)) liveDraw(root);
  if (!running) {
    clearInterval(LIVE.tick);
    LIVE.tick = 0;
  }
}

/* poll --------------------------------------------------------------------------------------- */
defineLayout('poll', {
  tint: true,
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 6);
    const votes = items.map(item => Math.max(0, numOf(item.value, ctx.lang)));
    const max = Math.max(...votes, 1);
    const sum = votes.reduce((a, b) => a + b, 0);
    const rows = items
      .map((item, i) => `<li class="X-vote" data-item="items.${i}" data-do="vote" role="button" tabindex="0"${r.attrs({ ...itemBuild(r, i, 200, 90), style: `${tintOf(i)};--f:${(votes[i] / max).toFixed(3)}` })}><i></i>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}<span data-ui>${sum ? `${Math.round((votes[i] / sum) * 100)} %` : ''}</span>${r.t('b', '', `items.${i}.value`, item.value ?? '0', { ph: '0' })}</li>`)
      .join('');
    return `<div class="X L-poll" data-live="poll">${r.heading()}<ul class="X-votes" data-list="items">${rows}</ul>${liveBar(liveButton('undo', 'undo', T('Letzte Stimme zurück', 'Take back the last vote')), liveButton('reset', 'replay', T('Zurücksetzen', 'Reset')))}</div>`;
  },
  sample: () => ({ eyebrow: 'Kurze Abstimmung', title: 'Womit fangen wir an?', items: [{ title: 'Meetings aufräumen', value: '0' }, { title: 'Rollen klären', value: '0' }, { title: 'Werkzeuge vereinfachen', value: '0' }, { title: 'Feedback üben', value: '0' }] }),
});
defineLive('poll', {
  start: root => ({ votes: Array.from(root.querySelectorAll('.X-vote > b'), b => parseNum(b.textContent, UI_LANG)?.value || 0), order: [] }),
  act(what, button, state, root) {
    if (what === 'undo') {
      const last = state.order.pop();
      if (last !== undefined) state.votes[last] -= 1;
      return;
    }
    const at = Array.from(root.querySelectorAll('.X-vote')).indexOf(button);
    if (at < 0) return;
    state.votes[at] += 1;
    state.order.push(at);
    button.classList.remove('is-hit');
    void button.offsetWidth;
    button.classList.add('is-hit');
  },
  draw(root, state) {
    const max = Math.max(...state.votes, 1);
    const sum = state.votes.reduce((a, b) => a + b, 0);
    root.querySelectorAll('.X-vote').forEach((row, i) => {
      row.style.setProperty('--f', (state.votes[i] / max).toFixed(3));
      row.querySelector('b').textContent = String(state.votes[i]);
      row.querySelector('span').textContent = sum ? `${Math.round((state.votes[i] / sum) * 100)} %` : '';
    });
  },
});

/* Lanes: shared by stickies and kanban ------------------------------------------------------- */
const laneTitles = s => pipes(s.columns);
function laneOf(item, titles) {
  const lane = String(item?.lane ?? '').trim();
  const n = Number.parseInt(lane, 10);
  if (n >= 1) return Math.min(n, titles.length) - 1;
  return Math.max(0, titles.findIndex(title => normKey(title) === normKey(lane)));
}
/** Items of a slide in their lanes: `card(item, i, lane)` draws one. */
function lanesHTML(s, r, card) {
  const titles = laneTitles(s);
  const items = (s.items || []).slice(0, 24);
  return `<div class="X-lanes" style="--n:${titles.length}" data-list="items">${titles
    .map((title, lane) => {
      const own = items.map((item, i) => [item, i]).filter(([item]) => laneOf(item, titles) === lane);
      return `<section class="X-lane" data-lane="${lane}"${r.attrs({ ...r.step ? { at: lane, d: 80 } : { at: 0, d: 160 + lane * 110 }, style: `${tintOf(lane)}` })}><header><h3 data-f="columns|${lane}">${esc(title)}</h3><span data-ui>${own.length}</span></header><div class="X-stack">${own.map(([item, i]) => card(item, i, lane)).join('')}</div></section>`;
    })
    .join('')}</div>`;
}
/** Dragging a card into another lane, used by both. */
const laneLive = {
  start: () => ({ lanes: {}, order: 0 }),
  drag(card, at, from) {
    card.style.translate = `${(at.x - from.x).toFixed(0)}px ${(at.y - from.y).toFixed(0)}px`;
  },
  drop(card, at, from, state, root) {
    card.style.translate = '';
    const lane = Array.from(root.querySelectorAll('.X-lane')).find(el => {
      const box = el.getBoundingClientRect();
      return at.clientX >= box.left && at.clientX <= box.right;
    });
    if (lane) state.lanes[card.dataset.item] = { lane: Number(lane.dataset.lane), at: (state.order += 1) };
  },
  draw(root, state) {
    for (const [item, { lane }] of Object.entries(state.lanes).sort((a, b) => a[1].at - b[1].at)) {
      const card = root.querySelector(`[data-item="${item}"]`);
      const stack = root.querySelector(`.X-lane[data-lane="${lane}"] .X-stack`);
      if (card && stack) stack.append(card);
    }
    root.querySelectorAll('.X-lane').forEach(el => (el.querySelector('header span').textContent = String(el.querySelectorAll('.X-stack > *').length)));
  },
};

/* stickies ----------------------------------------------------------------------------------- */
const stickyHTML = (item, i, r, color) => `<article class="X-sticky" data-item="items.${i}" data-drag${r.attrs({ at: 0, d: 260 + i * 60, fx: 'pop', style: `${tintOf(color)};--turn:${[-2.2, 1.4, -0.8, 2.4, -1.6, 0.9, 1.9][(i * 3) % 7]}deg` })}>${r.t('p', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('span', '', `items.${i}.name`, item.name, { ph: L('ph.name') })}</article>`;
defineLayout('stickies', {
  tint: true,
  render(s, r) {
    const items = (s.items || []).slice(0, 24);
    const wall = laneTitles(s).length > 1
      ? lanesHTML(s, r, (item, i, lane) => stickyHTML(item, i, r, lane))
      : `<div class="X-wall" style="--n:${items.length > 10 ? 6 : items.length > 6 ? 5 : items.length > 4 ? 4 : Math.max(items.length, 1)}" data-list="items">${items.map((item, i) => stickyHTML(item, i, r, i)).join('')}</div>`;
    return `<div class="X L-stickies" data-live="${laneTitles(s).length > 1 ? 'lanes' : 'wall'}">${r.heading()}${wall}</div>`;
  },
  sample: () => ({ eyebrow: 'Rückblick', title: 'Was behalten wir, was ändern wir?', columns: 'Weiter so | Aufhören | Anfangen', items: [{ title: 'Kurze Runde am Morgen', lane: '1' }, { title: 'Entscheidungen sofort notieren', lane: '1' }, { title: 'Meetings ohne Ziel', lane: '2' }, { title: 'Parallel an fünf Themen', lane: '2' }, { title: 'Freitags zeigen, was fertig ist', lane: '3' }, { title: 'Feedback nach jedem Termin', lane: '3' }] }),
});
defineLive('lanes', laneLive);
defineLive('wall', {
  start: () => ({ at: {} }),
  drag(card, at, from, state) {
    const old = state.at[card.dataset.item] || [0, 0];
    card.style.translate = `${(old[0] + at.x - from.x).toFixed(0)}px ${(old[1] + at.y - from.y).toFixed(0)}px`;
  },
  drop(card, at, from, state) {
    const old = state.at[card.dataset.item] || [0, 0];
    state.at[card.dataset.item] = [old[0] + at.x - from.x, old[1] + at.y - from.y];
  },
  draw(root, state) {
    for (const [item, [x, y]] of Object.entries(state.at)) {
      const card = root.querySelector(`[data-item="${item}"]`);
      if (card) card.style.translate = `${x.toFixed(0)}px ${y.toFixed(0)}px`;
    }
  },
});

/* kanban ------------------------------------------------------------------------------------- */
defineLayout('kanban', {
  tint: true,
  render(s, r) {
    const board = laneTitles(s).length ? s : { ...s, columns: T('Offen | In Arbeit | Fertig', 'To do | In progress | Done') };
    const cards = lanesHTML(board, r, (item, i) => `<article class="X-task" data-item="items.${i}" data-drag>${r.has(item.tag) || r.edit ? r.t('span', 'X-tag', `items.${i}.tag`, item.tag, { ph: L('ph.tag') }) : ''}${r.t('h4', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</article>`);
    return `<div class="X L-kanban" data-live="lanes">${r.heading()}${cards}</div>`;
  },
  sample: () => ({ eyebrow: 'Diese Woche', title: 'Woran wir arbeiten.', columns: 'Offen | In Arbeit | Fertig', items: [{ title: 'Interviews auswerten', tag: 'Research', lane: '1' }, { title: 'Pilotteam einladen', tag: 'Projekt', lane: '1' }, { title: 'Prototyp testen', tag: 'Design', lane: '2' }, { title: 'Leitfaden schreiben', tag: 'Projekt', lane: '2' }, { title: 'Ziele abgestimmt', tag: 'Projekt', lane: '3' }] }),
});

/* quiz --------------------------------------------------------------------------------------- */
const isRight = value => /^(richtig|korrekt|right|correct|ja|yes|true|wahr|x)$/i.test(String(value ?? '').trim());
defineLayout('quiz', {
  tint: true,
  mode: 'step',
  render(s, r) {
    const items = (s.items || []).slice(0, 6);
    const answers = items
      .map((item, i) => `<li class="X-answer${isRight(item.state) ? ' is-right' : ''}" data-item="items.${i}" data-do="pick" role="button" tabindex="0"${r.attrs({ at: 0, d: 260 + i * 110, style: `${tintOf(i)}` })}><b>${String.fromCharCode(65 + i)}</b>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${isRight(item.state) ? `<i class="X-check" data-at="1" data-fx="pop">${icon('check')}</i>` : ''}</li>`)
      .join('');
    const why = r.has(s.result) || r.edit ? `<div class="X-why" data-el="result"${r.attrs({ at: 1, d: 300 })}>${r.t('p', '', 'result', s.result, { ph: T('Auflösung', 'Solution') })}</div>` : '';
    return `<div class="X L-quiz n-${items.length}" data-live="quiz">${r.heading()}<ul class="X-answers" data-list="items">${answers}</ul>${why}</div>`;
  },
  sample: () => ({ eyebrow: 'Schätzfrage', title: 'Wie viele Meetings pro Woche sind zu viele?', items: [{ title: 'Fünf' }, { title: 'Zehn' }, { title: 'Das entscheidet ihr', state: 'richtig' }, { title: 'Zwanzig' }], result: 'Es zählt, wie viele davon eine Entscheidung bringen.' }),
});
defineLive('quiz', {
  start: () => ({ picked: [] }),
  act(what, answer, state) {
    if (!state.picked.includes(answer.dataset.item)) state.picked.push(answer.dataset.item);
    if (S.build === 0) next();
  },
  draw(root, state) {
    root.querySelectorAll('.X-answer').forEach(el => el.classList.toggle('is-picked', state.picked.includes(el.dataset.item)));
  },
});

/* wheel -------------------------------------------------------------------------------------- */
defineLayout('wheel', {
  tint: true,
  render(s, r) {
    const items = (s.items || []).slice(0, 12);
    const n = Math.max(items.length, 2);
    const arc = 360 / n;
    const at = deg => [100 + Math.sin((deg * Math.PI) / 180) * 98, 100 - Math.cos((deg * Math.PI) / 180) * 98].map(v => v.toFixed(2)).join(' ');
    // Five colours are always different from each other and from the ground; the last slice also differs from the first.
    const tone = i => (i === n - 1 && i % 5 === 0 ? 2 : i % 5) + 1;
    const slices = items.map((_, i) => `<path d="M100 100L${at(i * arc - arc / 2)}A98 98 0 0 1 ${at(i * arc + arc / 2)}Z" style="fill:var(--p${tone(i)})"/>`).join('');
    const names = items.map((item, i) => `<div class="X-slice" data-item="items.${i}" style="--a:${(i * arc).toFixed(2)}deg;color:var(--p${tone(i)}-ink)">${r.t('span', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}</div>`).join('');
    return `<div class="X L-wheel" data-live="wheel"><div class="X-side">${r.heading()}<p class="X-winner" data-ui aria-live="polite"></p>${liveBar(liveButton('spin', 'play', T('Drehen', 'Spin'), 'is-main'), liveButton('reset', 'replay', T('Zurücksetzen', 'Reset')))}</div><div class="X-wheel" data-el="wheel" data-do="spin"${r.attrs({ at: 0, d: 160, fx: 'zoom' })}><div class="X-disc n-${n > 8 ? 'many' : 'few'}" data-list="items"><svg viewBox="0 0 200 200" aria-hidden="true">${slices}</svg>${names}</div><i class="X-hub"></i><i class="X-pin"></i></div></div>`;
  },
  sample: () => ({ eyebrow: 'Wer beginnt?', title: 'Das Rad entscheidet.', items: [{ title: 'Alex' }, { title: 'Kim' }, { title: 'Robin' }, { title: 'Sascha' }, { title: 'Toni' }, { title: 'Mika' }] }),
});
defineLive('wheel', {
  start: () => ({ angle: 0, winner: -1, busy: false }),
  act(what, _, state, root) {
    if (state.busy) return;
    const n = root.querySelectorAll('.X-slice').length;
    if (!n) return;
    state.winner = Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n);
    const goal = (360 - (state.winner * 360) / n) % 360;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    state.angle = Math.floor(state.angle / 360) * 360 + (quiet ? 360 : 360 * 5) + goal + (Math.random() - 0.5) * (300 / n);
    state.busy = true;
    setTimeout(
      () => {
        state.busy = false;
        const now = UI.viewport.querySelector('.kn-slide.is-current [data-live="wheel"]');
        if (now) liveDraw(now);
      },
      quiet ? 60 : 4300,
    );
  },
  draw(root, state) {
    root.querySelector('.X-disc').style.rotate = `${state.angle.toFixed(1)}deg`;
    const slices = root.querySelectorAll('.X-slice');
    const done = !state.busy && state.winner >= 0;
    root.querySelector('.X-winner').textContent = done ? slices[state.winner]?.textContent || '' : '';
    root.classList.toggle('is-spinning', state.busy);
    slices.forEach((el, i) => el.classList.toggle('is-winner', done && i === state.winner));
  },
});

/* scale -------------------------------------------------------------------------------------- */
defineLayout('scale', {
  tint: true,
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 6);
    const rows = items
      .map((item, i) => {
        const v = clamp(numOf(item.value ?? '50', ctx.lang), 0, 100);
        return `<div class="X-scale" data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 200, 110), style: `${tintOf(i)};--v:${v}` })}>${r.t('b', '', `items.${i}.from`, item.from, { ph: T('Der eine Pol', 'One pole') })}<div class="X-rail"><i></i><span class="X-knob" data-drag role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(`${item.from || ''} – ${item.to || ''}`)}"></span></div>${r.t('b', '', `items.${i}.to`, item.to, { ph: T('Der andere Pol', 'The other pole') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</div>`;
      })
      .join('');
    return `<div class="X L-scale" data-live="scale">${r.heading()}<div class="X-scales" data-list="items">${rows}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Standortbestimmung', title: 'Wo stehen wir gerade?', items: [{ from: 'Tempo', to: 'Sorgfalt', value: '35' }, { from: 'Zentral', to: 'Vor Ort', value: '60' }, { from: 'Planen', to: 'Ausprobieren', value: '45' }, { from: 'Remote', to: 'Präsenz', value: '30' }] }),
});
defineLive('scale', {
  instant: true,
  start: root => ({ values: Array.from(root.querySelectorAll('.X-scale'), el => Number(el.style.getPropertyValue('--v')) || 0) }),
  drag(knob, at, from, state, root) {
    const row = knob.closest('.X-scale');
    const box = row.querySelector('.X-rail').getBoundingClientRect();
    const i = Array.from(root.querySelectorAll('.X-scale')).indexOf(row);
    state.values[i] = clamp(Math.round(((at.clientX - box.left) / box.width) * 100), 0, 100);
    liveDraw(root);
  },
  key(knob, by, state, root) {
    const i = Array.from(root.querySelectorAll('.X-scale')).indexOf(knob.closest('.X-scale'));
    state.values[i] = clamp(state.values[i] + by * 5, 0, 100);
  },
  draw(root, state) {
    root.querySelectorAll('.X-scale').forEach((row, i) => {
      row.style.setProperty('--v', String(state.values[i]));
      row.querySelector('.X-knob').setAttribute('aria-valuenow', String(state.values[i]));
    });
  },
});
