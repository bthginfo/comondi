/* Live elements: layouts a team uses together during the talk (timer, vote, sticky notes, board, quiz, wheel, scales …).
   What happens on them stays in this window: the script is not changed, a slide that is left and shown again keeps its
   state, "reset" brings the prepared one back. While editing, in the overview, in the presenter view, in PDF and
   PowerPoint they stand as written. A layout takes part with data-live="<kind>" on its root element. */
const LIVE = { state: new Map(), kinds: {}, tick: 0 };

function defineLive(kind, def) {
  LIVE.kinds[kind] = def;
}

/** Letters of the longest word (at least 6): narrow columns size their titles by it, so no word breaks in the middle. */
const longestWord = texts => Math.max(6, ...texts.flatMap(text => String(text ?? '').split(/[\s-]+/)).map(word => word.length));

/** Colours for the layouts of the files 41–44: the palette of the design "Plakat", else the chart colours of the brand. */
function tintSlide(el, light) {
  const { ground, on } = canvasColors();
  const colors = (BRAND.colors || {})[light ? 'light' : 'dark'] || {};
  const chart = [ground, ...(colors.chart || [])].filter((c, i, all) => all.indexOf(c) === i);
  const inks = [BRAND.colors?.dark?.bg || '#101418', '#ffffff'];
  const inkOn = c => (pcContrast(c, inks[0]) >= pcContrast(c, inks[1]) ? inks[0] : inks[1]);
  const values = { '--p-ground': 'var(--kn-bg)', '--p-ink': 'var(--kn-ink)', '--p-accent': 'var(--kn-accent)', '--p-lead': ground, '--p-lead-ink': on };
  for (let i = 0; i < 6; i += 1) {
    const color = chart[i % chart.length] || ground;
    values[`--p${i + 1}`] = color;
    values[`--p${i + 1}-ink`] = color === ground ? on : inkOn(color);
  }
  for (const [name, value] of Object.entries(values)) el.style.setProperty(name, value);
}

/** Style of the i-th colour field: its ground and the ink on it. */
const tintOf = i => `--cc:var(--p${(i % 6) + 1});--ci:var(--p${(i % 6) + 1}-ink)`;

const liveRoot = el => el?.closest?.('.kn-slide')?.querySelector('[data-live]') || null;
const liveActive = root => Boolean(root) && !S.edit && UI.viewport.contains(root) && root.closest('.kn-slide').classList.contains('is-current');

function liveState(root) {
  const key = root.closest('.kn-slide').dataset.uid;
  if (!LIVE.state.has(key)) LIVE.state.set(key, LIVE.kinds[root.dataset.live].start(root));
  return LIVE.state.get(key);
}

const liveDraw = root => LIVE.kinds[root.dataset.live].draw(root, liveState(root));

/** A slide has come in: what was done on it before is there again. */
function liveEnter(el) {
  const root = el.querySelector('[data-live]');
  if (!root || !LIVE.kinds[root.dataset.live] || S.edit) return;
  root.classList.add('is-live');
  if (LIVE.state.has(el.dataset.uid)) liveDraw(root);
}

function liveReset(root) {
  LIVE.state.delete(root.closest('.kn-slide').dataset.uid);
  show(S.index, S.build, false);
}

/** Buttons of a live layout: seen while presenting only. */
const liveButton = (act, iconName, label, cls = '') => `<button type="button" class="X-btn${cls ? ` ${cls}` : ''}" data-do="${act}" aria-label="${esc(label)}" title="${esc(label)}">${icon(iconName)}</button>`;
const liveBar = (...buttons) => `<div class="X-bar" data-ui>${buttons.join('')}</div>`;

function liveSetup() {
  const act = (target, event) => {
    const root = liveRoot(target);
    if (!liveActive(root)) return false;
    const button = target.closest('[data-do]');
    if (!button || !root.contains(button)) return false;
    if (button.dataset.do === 'reset') liveReset(root);
    else {
      const state = liveState(root);
      LIVE.kinds[root.dataset.live].act?.(button.dataset.do, button, state, root, event);
      if (root.isConnected) liveDraw(root);
    }
    return true;
  };
  UI.viewport.addEventListener('click', event => act(event.target, event));
  UI.viewport.addEventListener('keydown', event => {
    if (event.target.closest('button') && [' ', 'Enter'].includes(event.key) && liveActive(liveRoot(event.target))) event.stopPropagation();
    const item = event.target.closest('[data-do][tabindex]');
    if (item && [' ', 'Enter'].includes(event.key) && act(item, event)) {
      event.preventDefault();
      event.stopPropagation();
    }
    const knob = event.target.closest('[role="slider"]');
    if (knob && /^Arrow/.test(event.key) && liveActive(liveRoot(knob))) {
      event.preventDefault();
      event.stopPropagation();
      const root = liveRoot(knob);
      LIVE.kinds[root.dataset.live].key?.(knob, /Right|Up/.test(event.key) ? 1 : -1, liveState(root), root);
      liveDraw(root);
    }
  });
  // Dragging: a kind with `drag` gets the pointer in slide pixels, for as long as it is held.
  UI.viewport.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-drag]');
    const root = liveRoot(handle);
    if (!handle || !liveActive(root) || event.button) return;
    const kind = LIVE.kinds[root.dataset.live];
    const state = liveState(root);
    const box = root.getBoundingClientRect();
    const point = e => ({ x: (e.clientX - box.left) / UI.scale, y: (e.clientY - box.top) / UI.scale, clientX: e.clientX, clientY: e.clientY });
    const from = point(event);
    let moved = false;
    handle.setPointerCapture(event.pointerId);
    const move = e => {
      const at = point(e);
      if (!moved && Math.hypot(at.x - from.x, at.y - from.y) < 6 && !kind.instant) return;
      if (!moved) handle.classList.add('is-dragged');
      moved = true;
      kind.drag(handle, at, from, state, root);
    };
    const end = e => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      handle.classList.remove('is-dragged');
      if (moved) kind.drop?.(handle, point(e), from, state, root);
      if (moved) handle.addEventListener('click', ev => ev.stopImmediatePropagation(), { once: true, capture: true });
      if (moved) setTimeout(() => handle.isConnected && liveDraw(root), 0);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    if (kind.instant) move(event);
  });
}

/** Two soft tones when the time is over (only after someone has started the timer, so the browser allows it). */
function liveChime() {
  try {
    const audio = new AudioContext();
    [660, 880].forEach((tone, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + i * 0.28;
      osc.frequency.value = tone;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.16, at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 1);
    });
    setTimeout(() => audio.close(), 2000);
  } catch {
    /* No sound on this device: the clock shows it. */
  }
}
