// What happens before each screenshot of the visual guides. Keys match the guide and step ids in src/lib/help-guides.ts.
//
// A guide may have `setup(store, { language, t })`, which changes the throw-away copy before its server starts (switch
// on the guide's module, add the examples of examples.mjs), and `account: 'editor'` to sign in as the fictitious editor
// instead of the owner.
// A step receives { page, language, t, go, settle, post, get } and returns what to highlight:
//   highlight: CSS selector, Playwright locator, a list of them (their union) or a rectangle { x, y, width, height }
//   cursor:    optional pointer on a target (its centre) or { target, at: [x, y] } with fractions of the target's box
//   pad:       space around the highlight in CSS pixels (default 8); zoom: 1–3 enlarges small details
// Selectors use data attributes (data-help, data-action, data-tab …), never visible texts or CSS-module classes, so the
// recipes work in every website from the starter and in both CMS languages. Each guide starts in a fresh copy, so the
// steps may save, publish and upload freely.
import {
  exampleAppointments,
  exampleMenu,
  exampleNewsletter,
  examplePosts,
  exampleReservations,
  exampleShop,
  waitingChange,
  workday,
} from './examples.mjs';

const help = name => `[data-help="${name}"]`;
const openDialog = name => `${help(name)}[open]`;
const text = '[data-canvas-page] p[contenteditable="true"]';
const picture = '[data-canvas-page] [data-canvas-image]:has(img)';
/** „Rückgängig“ beside the clock, which opens the history. */
const undoButton = `${help('editor-history')} > button:not(${help('editor-versions')})`;
const publishButton = `[data-tour="editor"] ${help('publish-state')} button`;
/** The first target that can be seen; some controls exist twice, for the phone and for the computer. */
const seen = (page, selector) => page.locator(selector).filter({ visible: true }).first();

/** The editor on the homepage, reached like a person would: „Website“ and the homepage card. */
async function openHomeInEditor({ page, go, settle }, { outline = false } = {}) {
  await go('/admin?view=pages', '[data-page-overview-home]');
  await page.locator('[data-page-overview-home] [data-page-link]').first().click();
  await page.waitForSelector('[data-tour="editor"] [data-canvas-page] [contenteditable="true"]');
  await settle(1200);
  const shown = (await page.locator(help('editor-outline')).count()) > 0;
  if (shown !== outline) {
    await page.locator(help('editor-outline-toggle')).first().click();
    await settle(500);
  }
}

/** A paragraph with real text in the first part of the page. */
async function paragraph(page) {
  const candidates = page.locator(text);
  for (let index = 0; index < Math.min(await candidates.count(), 12); index++) {
    const candidate = candidates.nth(index);
    if (((await candidate.textContent()) ?? '').trim().length > 40 && (await candidate.isVisible())) return candidate;
  }
  return candidates.first();
}

/** The choice between German and English in the menu behind the name of the website. */
async function languageMenu({ page, settle }) {
  await page.locator(help('workspace-menu')).click();
  await settle(400);
  const option = language => `[role="menu"] [role^="menuitem"]:has([lang="${language}"])`;
  return { highlight: [option('de'), option('en')], cursor: { target: option('en'), at: [0.6, 0.7] }, pad: 6 };
}

/** The picture that takes the place of the old one: a motif of the starter, else the second one of the library. */
async function otherPicture(page) {
  const motif = page.locator('dialog[open] [data-media-id="motif-terrain"]');
  if (await motif.count()) return motif.first();
  const tiles = page.locator('dialog[open] [data-media-id]');
  return tiles.nth(Math.min(1, (await tiles.count()) - 1));
}

/** Scrolls the page and every scrolled area back to the top. */
async function toTop(page) {
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    for (const element of document.querySelectorAll('*'))
      if (element.scrollTop > 0) element.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(300);
}

async function blur(page) {
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
}

/** Opens a group of the navigation if the area sits in a collapsed one. */
async function revealNavigation(page, view) {
  await page.evaluate(id => {
    const item = document.querySelector(`#cms-admin-navigation [data-admin-view="${id}"]`);
    const group = item?.closest('[hidden]');
    if (group && group.previousElementSibling instanceof HTMLElement) group.previousElementSibling.click();
  }, view);
  await page.waitForTimeout(300);
  await page.locator(`#cms-admin-navigation [data-admin-view="${view}"]`).scrollIntoViewIfNeeded();
}

/** Two fictitious messages through the website's contact form (stored in the copy only; mail is off). */
async function sendEnquiries({ post, t }) {
  const message = (name, email, subject, body) =>
    post('/api/contact', {
      name,
      email,
      phone: '+49 30 1234567',
      subject,
      message: body,
      consent: true,
      elapsedMs: 8000,
    });
  await message(
    'Jonas Beispiel',
    'jonas.beispiel@example.com',
    t('Rückfrage zum Ablauf', 'Question about the process'),
    t(
      'Hallo, wie lange dauert es vom ersten Gespräch bis zum Start? Viele Grüße',
      'Hello, how long does it take from the first meeting to the start? Best regards',
    ),
  );
  await message(
    'Lena Beispiel',
    'lena.beispiel@example.com',
    t('Anfrage zu Ihrem Angebot', 'Enquiry about your services'),
    t(
      'Guten Tag, ich interessiere mich für Ihr Angebot und hätte gern einen Termin für ein erstes Gespräch. Wann passt es Ihnen in der nächsten Woche?',
      'Hello, I am interested in your services and would like to arrange a first meeting. When would suit you next week?',
    ),
  );
}

/** Switches a module on in draft and published content of the copy, keeping a configuration the website already has. */
function enableModule(store, key, fallback) {
  for (const side of ['draft', 'published']) {
    const config = store.state[side].config;
    const modules = (config.modules ??= {});
    modules[key] = { ...fallback, ...modules[key], enabled: true };
  }
}

const demoReservations = t => ({
  timeZone: 'Europe/Berlin',
  interval: 30,
  minNotice: 60,
  advanceDays: 45,
  holdHours: 12,
  tables: [
    { id: 'fenster', name: t('Fenster 1', 'Window 1'), capacity: 2, active: true },
    { id: 'fenster-2', name: t('Fenster 2', 'Window 2'), capacity: 2, active: true },
    { id: 'runde', name: t('Runder Tisch', 'Round table'), capacity: 6, active: true },
  ],
  windows: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(day => ({
    id: 'abend-' + day,
    day,
    start: '17:30',
    end: '22:00',
    duration: 120,
  })),
  closures: [],
});

/** An entry of the club, saved the way its administration does it. Returns its id. */
async function clubEntry(page, base, kind, data) {
  const response = await page.request.post(`${base}/api/club/${kind}`, {
    headers: { origin: base, 'x-club-workspace': 'cms' },
    data,
  });
  if (!response.ok()) throw new Error(`/api/club/${kind}: ${response.status()} ${await response.text()}`);
  return response.json();
}

/** A time so many days from today, for entries that belong to the coming or the past week. */
function clubTime(day, hour, minute) {
  const date = new Date();
  date.setDate(date.getDate() + day);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

/** The headline of the flyer the Flyer Studio guide works on (set in its „text“ step). */
let flyerHeadline = '';

export const recipes = {
  'erste-schritte': {
    // One change waits, so the heading says what the guide describes.
    setup: (store, { t }) =>
      waitingChange(store, t('Wir freuen uns auf Ihre Nachricht.', 'We look forward to hearing from you.')),
    steps: {
      uebersicht: async helpers => {
        await sendEnquiries(helpers);
        await helpers.go('/admin', help('dashboard-status'));
        return { highlight: help('dashboard-status'), pad: 10 };
      },
      aufgaben: async ({ page }) => {
        const tasks = page.locator(help('dashboard-tasks'));
        return { highlight: tasks, cursor: { target: tasks.locator('button').first(), at: [0.7, 0.7] }, pad: 6 };
      },
      navigation: async () => ({ highlight: '#cms-admin-navigation nav', pad: 6 }),
      'schnell-finden': async ({ page, settle, t }) => {
        await page.locator(help('workspace-search-button')).click();
        await settle(300);
        await page.keyboard.type(t('Team', 'team'), { delay: 60 });
        await settle(600);
        return {
          highlight: openDialog('workspace-search'),
          cursor: { target: `${help('workspace-search-results')} [role="option"]`, at: [0.4, 0.6] },
          pad: 0,
        };
      },
      hilfe: async ({ page, settle }) => {
        await page.locator(`${openDialog('workspace-search')} [data-action="close"]`).click();
        await settle(500);
        return { highlight: help('header-help'), cursor: { target: help('header-help'), at: [0.62, 0.7] }, pad: 6 };
      },
    },
  },

  'text-aendern': {
    steps: {
      'seite-waehlen': async ({ go }) => {
        await go('/admin?view=pages', '[data-page-overview-home]');
        return {
          highlight: [help('page-overview-tools'), '[data-page-overview-home]'],
          cursor: { target: '[data-page-overview-home]', at: [0.5, 0.5] },
          pad: 6,
        };
      },
      'text-anklicken': async helpers => {
        await openHomeInEditor(helpers, { outline: false });
        const target = await paragraph(helpers.page);
        await target.scrollIntoViewIfNeeded();
        await helpers.settle(300);
        return { highlight: target, cursor: { target, at: [0.55, 0.6] }, pad: 8 };
      },
      tippen: async ({ page, settle, t }) => {
        const target = await paragraph(page);
        await target.click();
        await settle(300);
        await page.keyboard.press('Control+End');
        await page.keyboard.type(t(' Wir freuen uns auf Ihre Nachricht.', ' We look forward to hearing from you.'), {
          delay: 25,
        });
        await settle(700);
        return { highlight: target, pad: 8 };
      },
      speichern: async () => ({
        highlight: help('editor-save'),
        cursor: { target: help('editor-save'), at: [0.7, 0.7] },
        pad: 6,
      }),
      rueckgaengig: async ({ page, settle }) => {
        await blur(page);
        await settle(400);
        return {
          highlight: help('editor-history'),
          cursor: { target: undoButton, at: [0.75, 0.8] },
          pad: 6,
        };
      },
    },
  },

  'bild-austauschen': {
    steps: {
      'bild-bearbeiten': async helpers => {
        await openHomeInEditor(helpers);
        const target = helpers.page.locator(picture).first();
        await target.scrollIntoViewIfNeeded();
        await target.click();
        await helpers.settle(500);
        return {
          highlight: [help('image-edit'), help('image-crop'), help('image-words')],
          cursor: { target: help('image-edit'), at: [0.6, 0.7] },
          pad: 6,
        };
      },
      mediathek: async ({ page, settle }) => {
        await page.locator(help('image-edit')).click();
        await page.waitForSelector('dialog[open] [data-media-id]');
        await settle(700);
        const choice = await otherPicture(page);
        return { highlight: choice, cursor: { target: choice, at: [0.5, 0.45] }, pad: 6 };
      },
      hochladen: async ({ page, settle }) => {
        const upload = page.locator(`dialog[open] ${help('media-upload')}`);
        await upload.scrollIntoViewIfNeeded();
        await settle(300);
        return { highlight: upload, cursor: { target: upload, at: [0.7, 0.7] }, pad: 6 };
      },
      ausschnitt: async ({ page, settle }) => {
        await (await otherPicture(page)).click();
        await page.waitForSelector('dialog[open]', { state: 'detached' });
        await settle(900);
        const crop = page.locator(help('image-crop'));
        if (await crop.isEnabled()) {
          await crop.click();
          await settle(600);
          const area = page.locator(help('image-crop-area'));
          if (await area.count()) return { highlight: area, cursor: { target: area, at: [0.5, 0.5] }, pad: 4 };
        }
        return { highlight: crop, cursor: { target: crop, at: [0.6, 0.7] }, pad: 6 };
      },
      beschreibung: async ({ page, settle, t }) => {
        // Enter ends the crop, the picture stays selected.
        if (await page.locator(help('image-crop-area')).count()) await page.keyboard.press('Enter');
        await settle(400);
        await page.locator(help('image-words')).click();
        const field = page.locator(help('image-alt'));
        // The words fit the motif of the starter; another picture keeps the ones it has.
        const motif = (await page.locator(`${picture} img[src*="/motifs/terrain"]`).count()) > 0;
        if (motif || !(await field.inputValue()))
          await field.fill(t('Landschaftsmodell aus geschichteter Pappe', 'Landscape model of layered cardboard'));
        await settle(300);
        return { highlight: field, cursor: { target: field, at: [0.6, 0.6] }, pad: 6 };
      },
      uebernehmen: async ({ page, settle }) => {
        await page.keyboard.press('Escape');
        await settle(500);
        return {
          highlight: help('editor-save'),
          cursor: { target: help('editor-save'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
    },
  },

  abschnitte: {
    steps: {
      aufbau: async helpers => {
        await openHomeInEditor(helpers, { outline: true });
        return { highlight: help('editor-outline'), pad: 0 };
      },
      hinzufuegen: async () => {
        const add = `${help('editor-outline')} ${help('add-section')}`;
        return { highlight: add, cursor: { target: add, at: [0.6, 0.7] }, pad: 4 };
      },
      bibliothek: async ({ page, settle, t }) => {
        await page.locator(`${help('editor-outline')} ${help('add-section')}`).click();
        await page.waitForSelector(help('section-library'));
        await settle(900);
        await page
          .locator(`${help('section-library')} input`)
          .first()
          .fill(t('Fragen', 'questions'));
        await settle(1200);
        return {
          highlight: help('section-library'),
          cursor: { target: `${help('section-library')} [data-section-type]`, at: [0.5, 0.4] },
          pad: 0,
        };
      },
      verschieben: async ({ page, settle }) => {
        // „Abbrechen“ stands in the bar of the editor while the library is open.
        await page.locator('[data-tour="editor"] [data-action="close"]').click();
        await settle(700);
        await page.locator('[data-section-row]').nth(1).locator('[data-sort-body]').click();
        await settle(700);
        const bar = help('section-toolbar');
        return {
          highlight: [`${bar} [data-action="up"]`, `${bar} [data-action="down"]`],
          cursor: { target: `${bar} [data-action="down"]`, at: [0.75, 0.8] },
          pad: 6,
        };
      },
      ausblenden: async ({ page, settle }) => {
        await page.locator('[data-section-row]').nth(2).locator('[data-sort-body]').click();
        await settle(500);
        const hide = page.locator(`${help('section-toolbar')} [data-action="visibility"]`);
        await hide.click();
        await settle(500);
        return { highlight: hide, cursor: { target: hide, at: [0.75, 0.8] }, pad: 6 };
      },
      entfernen: async ({ page, settle }) => {
        await page.locator('[data-section-row]').nth(1).locator('[data-sort-body]').click();
        await settle(500);
        await page.locator(`${help('section-toolbar')} [data-action="remove"]`).click();
        await settle(700);
        return {
          highlight: help('editor-history'),
          cursor: { target: undoButton, at: [0.75, 0.8] },
          pad: 6,
        };
      },
    },
  },

  veroeffentlichen: {
    steps: {
      stand: async helpers => {
        const { page, go, settle, t } = helpers;
        // A saved change that is not online yet.
        await openHomeInEditor(helpers, { outline: false });
        const target = await paragraph(page);
        await target.click();
        await page.keyboard.press('Control+End');
        await page.keyboard.type(t(' Wir freuen uns auf Ihre Nachricht.', ' We look forward to hearing from you.'), {
          delay: 15,
        });
        await settle(300);
        await blur(page);
        await seen(page, help('editor-save')).click();
        // The button leaves once the draft is kept.
        await page.waitForSelector(help('editor-save'), { state: 'detached' });
        await settle(600);
        await go('/admin?view=pages', '[data-page-overview-home]');
        return {
          highlight: [help('page-overview-stamp'), help('page-filters')],
          cursor: { target: '[data-filter="changes"]', at: [0.7, 0.7] },
          pad: 6,
        };
      },
      karte: async ({ page, settle }) => {
        await page.locator('[data-filter="changes"]').click();
        await settle(500);
        const card = page.locator('[data-page-overview-home]');
        return {
          highlight: card,
          cursor: { target: card.locator('[data-page-link]').first(), at: [0.7, 0.7] },
          pad: 6,
        };
      },
      vorschau: async ({ page, settle }) => {
        await page.locator('[data-page-overview-home] [data-page-link]').first().click();
        await page.waitForSelector('[data-tour="editor"] [data-canvas-page] [contenteditable="true"]');
        await settle(900);
        await page.locator(`${help('editor-devices')} [data-device="mobile"]`).click();
        await settle(900);
        return {
          highlight: help('editor-devices'),
          cursor: { target: `${help('editor-devices')} [data-device="mobile"]`, at: [0.6, 0.7] },
          pad: 6,
        };
      },
      veroeffentlichen: async () => ({
        highlight: publishButton,
        cursor: { target: publishButton, at: [0.7, 0.7] },
        pad: 6,
      }),
      pruefen: async ({ page, settle }) => {
        await seen(page, publishButton).click();
        await page.waitForSelector(openDialog('publication-review'));
        await settle(800);
        return {
          highlight: `${openDialog('publication-review')} ${help('publish-now')}`,
          cursor: { target: `${openDialog('publication-review')} ${help('publish-now')}`, at: [0.7, 0.7] },
          pad: 6,
        };
      },
      versionen: async ({ page, settle }) => {
        await page
          .locator(`${openDialog('publication-review')} ${help('publish-now')}`)
          .first()
          .click();
        // The window says that the website is online and stays until somebody closes it.
        await page.waitForSelector(`${openDialog('publication-review')} [data-moment="done"]`, { timeout: 60000 });
        await settle(600);
        await page.keyboard.press('Escape');
        await page.waitForSelector(openDialog('publication-review'), { state: 'detached' });
        await settle(600);
        // Once everything is online, the menu of the page opens the history.
        await page.locator(help('editor-page-menu')).click();
        await settle(500);
        await page.locator(`${help('editor-page-menu')} + [popover] button:has(> svg.lucide-history)`).click();
        const versions = help('versions-list');
        await page.waitForSelector(`${versions} [data-revision]`);
        await settle(1200);
        return {
          highlight: page.locator(versions).locator('xpath=..'),
          cursor: { target: `${versions} [data-revision]`, at: [0.7, 0.7] },
          pad: 2,
        };
      },
    },
  },

  beitrag: {
    setup: (store, { t }) => examplePosts(store, t),
    steps: {
      anlegen: async ({ go }) => {
        await go('/admin?view=blog', help('blog-create'));
        return { highlight: help('blog-create'), cursor: { target: help('blog-create'), at: [0.7, 0.7] }, pad: 8 };
      },
      angaben: async ({ page, settle, t }) => {
        await page.locator(help('blog-create')).click();
        await page.waitForSelector(`${help('post-preview')} [data-write]`);
        await settle(900);
        // The title and the introduction are the first two texts of the page.
        const texts = page.locator(`${help('post-preview')} [data-write]`);
        await texts.first().click();
        await page.keyboard.type(t('Fünf Fragen vor dem ersten Termin', 'Five questions before our first meeting'));
        await texts.nth(1).click();
        await page.keyboard.type(
          t(
            'Was wir vorab klären, damit das erste Gespräch gleich weiterhilft.',
            'What we clarify beforehand so that the first meeting moves things forward.',
          ),
        );
        // The bars above the page come back once somebody pauses.
        await page.waitForSelector('[data-post-writer]:not([data-typing])');
        await settle(500);
        return {
          highlight: [texts.first(), texts.nth(1)],
          cursor: { target: texts.first(), at: [0.7, 0.55] },
          pad: 14,
        };
      },
      text: async ({ page, settle, t }) => {
        const target = page.locator(`${help('post-preview')} [data-write]`).nth(2);
        await target.click();
        await settle(400);
        await page.keyboard.type(
          t(
            'Ein gutes erstes Gespräch beginnt mit klaren Fragen. Diese fünf helfen uns, Ihr Vorhaben schnell einzuschätzen.',
            'A good first meeting starts with clear questions. These five help us understand your project quickly.',
          ),
          { delay: 4 },
        );
        await target.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await page.waitForSelector('[data-post-writer]:not([data-typing])');
        await settle(700);
        return { highlight: target, pad: 10 };
      },
      speichern: async ({ page, settle }) => {
        await blur(page);
        await settle(500);
        const save = page.locator(help('post-save'));
        return {
          highlight: [save, help('post-publish')],
          cursor: { target: save, at: [0.6, 0.65] },
          pad: 6,
        };
      },
      blog: async ({ page, settle }) => {
        const save = page.locator(help('post-save'));
        if ((await save.count()) && (await save.isEnabled())) {
          await save.click();
          await settle(1000);
        }
        await page.locator(help('post-back')).click();
        await settle(900);
        // „Einschalten“ stands in the sentence as long as the blog is hidden.
        const turnOn = page.locator(`${help('blog-status')} button`);
        return {
          highlight: help('blog-status'),
          cursor: { target: (await turnOn.count()) ? turnOn : help('blog-settings'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
    },
  },

  medien: {
    steps: {
      hochladen: async ({ go }) => {
        await go('/admin?view=media', help('media-upload'));
        return {
          highlight: help('media-upload'),
          cursor: { target: help('media-upload'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
      suchen: async () => ({
        highlight: [help('media-search'), `${help('media-grid')} button`],
        cursor: { target: `${help('media-grid')} button`, at: [0.5, 0.45] },
        pad: 6,
      }),
      beschreiben: async ({ page, settle }) => {
        await page
          .locator(`${help('media-grid')} button`)
          .first()
          .click();
        await page.waitForSelector(help('media-dialog'));
        await settle(700);
        // On to a picture that a page uses, so that the last step can show where.
        for (let index = 0; index < 12 && !(await page.locator(`${help('media-usage')} li`).count()); index++) {
          await page.keyboard.press('ArrowRight');
          await settle(300);
        }
        const field = page.locator(help('media-alt'));
        return { highlight: field, cursor: { target: field.locator('input, textarea'), at: [0.7, 0.6] }, pad: 6 };
      },
      fokus: async ({ page, settle }) => {
        await toTop(page);
        await settle(300);
        return {
          highlight: `${help('media-focus')} img`,
          cursor: { target: `${help('media-focus')} [data-focus-handle]`, at: [0.6, 0.6] },
          pad: 0,
        };
      },
      verwendung: async ({ page, settle }) => {
        const usage = page.locator(help('media-usage'));
        await usage.scrollIntoViewIfNeeded();
        await settle(300);
        return { highlight: usage, pad: 8 };
      },
    },
  },

  anfragen: {
    steps: {
      postfach: async helpers => {
        await sendEnquiries(helpers);
        await helpers.go('/admin?view=inquiries', help('inquiries-list'));
        return {
          highlight: help('inquiries-list'),
          cursor: { target: `${help('inquiries-list')} [data-inquiry-id]`, at: [0.6, 0.5] },
          pad: 6,
        };
      },
      lesen: async ({ page, settle }) => {
        await page
          .locator(`${help('inquiries-list')} [data-inquiry-id]`)
          .first()
          .click();
        await settle(700);
        const header = page.locator(help('inquiry-header'));
        return {
          highlight: header,
          cursor: { target: header.locator('a[href^="mailto:"]').last(), at: [0.6, 0.6] },
          pad: 6,
        };
      },
      status: async ({ page, settle }) => {
        const field = page.locator(help('inquiry-status'));
        const working = field.locator('[data-value="in-progress"]');
        await working.click();
        await settle(800);
        await field.scrollIntoViewIfNeeded();
        await settle(300);
        return { highlight: field, cursor: { target: working, at: [0.6, 0.6] }, pad: 6 };
      },
      notiz: async ({ page, settle, t }) => {
        const field = page.locator(help('inquiry-note'));
        await field
          .locator('textarea')
          .fill(t('Rückruf am Dienstag um 10 Uhr vereinbart.', 'Call back arranged for Tuesday at 10 am.'));
        await field.scrollIntoViewIfNeeded();
        await settle(300);
        return { highlight: field, cursor: { target: field.locator('textarea'), at: [0.7, 0.6] }, pad: 6 };
      },
      finden: async ({ page, settle }) => {
        // Leaving the field saves the note.
        await blur(page);
        await settle(800);
        await toTop(page);
        return {
          highlight: [help('inquiries-toolbar'), help('inquiries-export')],
          cursor: { target: help('inquiries-export'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
    },
  },

  zugang: {
    steps: {
      oeffnen: async ({ page, go }) => {
        await go('/admin', help('dashboard-status'));
        await revealNavigation(page, 'settings');
        return {
          highlight: '#cms-admin-navigation [data-admin-view="settings"]',
          cursor: { target: '#cms-admin-navigation [data-admin-view="settings"]', at: [0.4, 0.65] },
          pad: 4,
        };
      },
      passwort: async ({ page, settle }) => {
        await page.locator('#cms-admin-navigation [data-admin-view="settings"]').click();
        await settle(700);
        await page.locator('[data-area="security"]').click();
        await settle(600);
        const form = page.locator(help('password-form'));
        return { highlight: form, cursor: { target: form.locator('input').first(), at: [0.4, 0.6] }, pad: 6 };
      },
      darstellung: async ({ page, settle }) => {
        await page.locator('[data-area="app"]').click();
        await settle(600);
        return {
          highlight: help('cms-scheme'),
          cursor: { target: '[data-scheme-option="dark"]', at: [0.6, 0.7] },
          pad: 6,
        };
      },
      sprache: languageMenu,
    },
  },

  'mein-zugang': {
    account: 'editor',
    steps: {
      oeffnen: async ({ page, go }) => {
        await go('/admin', '#cms-admin-navigation');
        await revealNavigation(page, 'account');
        return {
          highlight: '#cms-admin-navigation [data-admin-view="account"]',
          cursor: { target: '#cms-admin-navigation [data-admin-view="account"]', at: [0.4, 0.65] },
          pad: 4,
        };
      },
      passwort: async ({ page, settle }) => {
        await page.locator('#cms-admin-navigation [data-admin-view="account"]').click();
        await settle(800);
        const form = page.locator(help('password-form'));
        return { highlight: form, cursor: { target: form.locator('input').first(), at: [0.4, 0.6] }, pad: 6 };
      },
      darstellung: async ({ page, settle }) => {
        // The choice stands below the password; the picture starts with that form, so nothing is cut at the top.
        await page
          .locator(help('password-form'))
          .evaluate(form => form.scrollIntoView({ block: 'start', behavior: 'instant' }));
        await settle(300);
        return {
          highlight: help('cms-scheme'),
          cursor: { target: '[data-scheme-option="dark"]', at: [0.6, 0.7] },
          pad: 6,
        };
      },
      sprache: languageMenu,
    },
  },

  termine: {
    setup: (store, { language }) => {
      enableModule(store, 'consultations', {});
      exampleAppointments(store, language);
    },
    steps: {
      zeitfenster: async ({ page, go, settle }) => {
        await go('/admin', '#cms-admin-navigation');
        await revealNavigation(page, 'appointments');
        await page.locator('#cms-admin-navigation [data-admin-view="appointments"]').click();
        await page.locator(`[data-day="${workday(1)}"]`).click();
        const form = page.locator(help('appointments-form'));
        await form.waitFor();
        await settle(800);
        await form.locator('input[type="datetime-local"]').fill(`${workday(1)}T16:30`);
        await form.locator('input[type="number"]').fill('30');
        await form.scrollIntoViewIfNeeded();
        await settle(300);
        return { highlight: form, cursor: { target: form.locator('button[type="submit"]'), at: [0.7, 0.7] }, pad: 6 };
      },
      liste: async ({ page, settle }) => {
        await page.locator(`${help('appointments-form')} button[type="submit"]`).click();
        await settle(900);
        await blur(page);
        const day = page.locator(help('appointments-slots'));
        await day.scrollIntoViewIfNeeded();
        await settle(400);
        return { highlight: day, cursor: { target: day.locator('[data-remove]').first(), at: [0.6, 0.7] }, pad: 6 };
      },
      buchungen: async ({ page, settle }) => {
        await toTop(page);
        await page.locator('[data-tab="bookings"]').click();
        await settle(700);
        return {
          highlight: ['[data-tab="bookings"]', help('appointments-bookings')],
          cursor: { target: '[data-tab="bookings"]', at: [0.6, 0.7] },
          pad: 6,
        };
      },
    },
  },

  shop: {
    setup: (store, { t }) => exampleShop(store, t),
    steps: {
      sortiment: async ({ page, go, settle }) => {
        await go('/admin?view=commerce', help('commerce-tabs'));
        await page.locator(`${help('commerce-tabs')} [data-tab="products"]`).click();
        await settle(600);
        return {
          highlight: [help('commerce-tabs'), help('commerce-add-product')],
          cursor: { target: help('commerce-add-product'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
      produkt: async ({ page, settle, t }) => {
        await page.locator(help('commerce-add-product')).click();
        await settle(700);
        const product = page.locator(help('commerce-product')).last();
        const inputs = product.locator('input');
        await inputs.first().fill(t('Beratungsgespräch, 60 Minuten', 'Consultation, 60 minutes'));
        await inputs.nth(1).fill('90');
        await product
          .locator('textarea')
          .first()
          .fill(
            t(
              'Ein persönliches Gespräch zu Ihrem Vorhaben, vor Ort oder per Video.',
              'A personal conversation about your project, in person or by video.',
            ),
          );
        // The panel from its start: picture, name, price and description.
        await product.evaluate(element => {
          for (let node = element.parentElement; node; node = node.parentElement) node.scrollTop = 0;
        });
        await settle(500);
        return {
          highlight: product.locator('xpath=..'),
          cursor: { target: inputs.first(), at: [0.6, 0.6] },
          pad: 4,
        };
      },
      bestellungen: async ({ page, settle }) => {
        await page.evaluate(() => window.scrollTo(0, 0));
        await settle(300);
        await page.locator(`${help('commerce-tabs')} [data-tab="orders"]`).click();
        await settle(900);
        const tab = `${help('commerce-tabs')} [data-tab="orders"]`;
        return { highlight: [tab, help('commerce-orders')], cursor: { target: tab, at: [0.6, 0.7] }, pad: 6 };
      },
      veroeffentlichen: async () => ({
        highlight: help('commerce-actions'),
        cursor: { target: `${help('commerce-actions')} [data-step]`, at: [0.7, 0.7] },
        pad: 6,
      }),
    },
  },

  speisekarte: {
    setup: (store, { t }) => enableModule(store, 'restaurantMenu', { categories: exampleMenu(t) }),
    steps: {
      kategorie: async ({ page, go, settle, t }) => {
        await go('/admin?view=restaurant-menu', help('menu-categories'));
        await page.locator(help('menu-add-category')).click();
        await settle(600);
        await page
          .locator(`${help('menu-category-name')} textarea`)
          .last()
          .fill(t('Offene Weine', 'Wines by the glass'));
        await settle(400);
        return {
          highlight: help('menu-categories'),
          cursor: { target: help('menu-add-category'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
      eintrag: async ({ page, settle, t }) => {
        // The new heading is still being written; leaving it moves the button below.
        await blur(page);
        await settle(400);
        await page.locator(help('menu-add-item')).last().click();
        await settle(700);
        const item = page.locator(help('menu-item')).last();
        const fields = item.locator('input, textarea');
        await fields.nth(0).fill(t('Grauburgunder, trocken', 'Pinot Gris, dry'));
        await fields.nth(1).fill(t('Aus der Pfalz, 0,1 l', 'From the Palatinate, 0.1 l'));
        await item
          .locator('input[inputmode="decimal"], input[inputmode="numeric"]')
          .last()
          .fill(t('4,50', '4.50'))
          .catch(() => undefined);
        await item.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(500);
        return { highlight: item, cursor: { target: fields.nth(0), at: [0.6, 0.6] }, pad: 4 };
      },
      veroeffentlichen: async ({ page, settle }) => {
        await toTop(page);
        const save = page.locator(`${help('hospitality-actions')} [data-step="save"]`);
        if ((await save.count()) && (await save.isEnabled())) {
          await save.click();
          await settle(1200);
        }
        return {
          highlight: help('hospitality-actions'),
          cursor: { target: `${help('hospitality-actions')} [data-step]`, at: [0.7, 0.7] },
          pad: 6,
        };
      },
    },
  },

  reservierungen: {
    setup: (store, { t }) => {
      for (const side of ['draft', 'published']) {
        const modules = (store.state[side].config.modules ??= {});
        const current = modules.reservations;
        modules.reservations =
          current?.settings?.tables?.length && current.settings.windows?.length
            ? { ...current, enabled: true }
            : { enabled: true, settings: demoReservations(t) };
      }
      exampleReservations(store, t);
    },
    steps: {
      tische: async ({ page, go, settle }) => {
        await go('/admin?view=reservations', help('reservation-tabs'));
        await page.locator('[data-tab="settings"]').click();
        await page.waitForSelector(help('reservation-settings'));
        await settle(800);
        return {
          highlight: help('reservation-settings'),
          cursor: { target: `${help('reservation-settings')} input`, at: [0.6, 0.6] },
          pad: 8,
        };
      },
      anfragen: async ({ page, go, settle, post, t }) => {
        // A fictitious guest asks for a table through the public reservation API, as the website's widget would.
        // Times that the website's own opening hours do not offer are skipped.
        const ask = (date, time) =>
          post('/api/reservations', {
            date,
            time,
            party: 2,
            name: 'Lena Beispiel',
            email: 'lena.beispiel@example.com',
            note: t('Wenn möglich am Fenster.', 'By the window if possible.'),
            language: t('de', 'en'),
            requestId: crypto.randomUUID(),
          }).then(
            () => true,
            () => false,
          );
        for (const [day, time] of [
          [1, '19:30'],
          [1, '19:00'],
          [2, '19:00'],
          [4, '12:30'],
          [6, '18:00'],
        ])
          if (await ask(workday(day), time)) break;
        await go('/admin?view=reservations', help('reservation-entry'));
        // The evening with the tables that are taken.
        await page.locator(`[data-day="${workday(1)}"]`).click();
        await settle(800);
        return { highlight: help('reservation-entry'), pad: 8 };
      },
      zusagen: async ({ page }) => {
        const decision = page.locator(help('reservation-decision')).first();
        return { highlight: decision, cursor: { target: decision.locator('button').last(), at: [0.7, 0.7] }, pad: 6 };
      },
    },
  },

  verein: {
    setup: store => enableModule(store, 'clubManagement', {}),
    steps: {
      woche: async ({ page, base, go, settle, t }) => {
        // A form that was started asks before the page is left.
        page.on('dialog', dialog => void dialog.accept());
        const team = await clubEntry(page, base, 'teams', {
          name: t('Erste Mannschaft', 'First team'),
          shortName: t('Erste', 'First'),
          description: '',
          color: '#14573a',
          category: '',
          competition: '',
          season: '',
          homeVenue: t('Sportplatz am Wald', 'Forest ground'),
        });
        const venue = t('Sportplatz am Wald', 'Forest ground');
        for (const [day, title] of [
          [1, 'Training'],
          [3, 'Training'],
        ])
          await clubEntry(page, base, 'trainings', {
            teamId: team.id,
            title,
            startsAt: clubTime(day, 18, 30),
            endsAt: clubTime(day, 20, 0),
            location: venue,
            details: '',
            equipment: '',
          });
        for (const [day, opponent, home] of [
          [-2, t('SV Beispielstadt', 'Sample Town FC'), true],
          [5, t('TSV Musterdorf', 'Example United'), false],
        ])
          await clubEntry(page, base, 'matches', {
            teamId: team.id,
            opponent,
            startsAt: clubTime(day, 15, 0),
            venue: home ? venue : '',
            home,
            status: 'scheduled',
            public: false,
            notes: '',
            ourScore: null,
            theirScore: null,
          });
        await go('/admin/club', help('club-next'));
        await settle(900);
        return { highlight: help('club-week'), cursor: { target: help('club-next'), at: [0.7, 0.7] }, pad: 14 };
      },
      team: async ({ page, go, settle, t }) => {
        await go('/admin/club?view=teams', help('club-add'));
        await page.locator(help('club-add')).click();
        const form = page.locator(openDialog('club-form'));
        const fields = form.locator('input:not([type="color"], [type="checkbox"], [type="radio"])');
        await fields.nth(0).fill(t('U13 Mädchen', 'U13 girls'));
        await fields.nth(1).fill('U13');
        await form.locator('[role="radio"]').nth(5).click();
        await blur(page);
        await settle(600);
        return {
          highlight: form,
          cursor: { target: form.locator('button[type="submit"]'), at: [0.7, 0.7] },
          pad: 4,
        };
      },
      mitglieder: async ({ page, go, settle, t }) => {
        await go('/admin/club?view=people', help('club-add'));
        await page.locator(help('club-add')).click();
        const form = page.locator(openDialog('club-invite'));
        const fields = form.locator('input:not([type="checkbox"])');
        await fields.nth(0).fill(t('Lena Beispiel', 'Lena Sample'));
        await fields.nth(1).fill('lena.beispiel@example.com');
        await form.locator('label:has(input[type="checkbox"])').first().click();
        await blur(page);
        await settle(600);
        return {
          highlight: form,
          cursor: { target: form.locator('button[type="submit"]'), at: [0.7, 0.7] },
          pad: 4,
        };
      },
      termin: async ({ page, go, settle }) => {
        await go('/admin/club', help('club-next'));
        // On the computer every day of the week has its own plus.
        await page
          .locator(`section:has(> ${help('club-entry')}) li[data-free]:not([data-today]) button`)
          .first()
          .click();
        const form = page.locator(openDialog('club-form'));
        await form.waitFor();
        await blur(page);
        await settle(600);
        return { highlight: form, cursor: { target: form.locator('[aria-pressed]').nth(1), at: [0.6, 0.7] }, pad: 4 };
      },
      ergebnis: async ({ page, go, settle }) => {
        await go('/admin/club', help('club-next'));
        await page.locator(help('club-next')).click();
        const form = page.locator(openDialog('club-result'));
        const goals = form.locator('input[inputmode="numeric"]');
        await goals.nth(0).fill('3');
        await goals.nth(1).fill('1');
        await blur(page);
        await settle(600);
        return {
          highlight: form,
          cursor: { target: form.locator('button[type="submit"]'), at: [0.7, 0.7] },
          pad: 4,
        };
      },
    },
  },

  newsletter: {
    setup: (store, { language, t }) => exampleNewsletter(store, t, language),
    steps: {
      neu: async ({ page, go, settle }) => {
        page.on('dialog', dialog => void dialog.accept());
        await go('/admin/newsletter', help('newsletter-new'));
        await settle(500);
        return {
          highlight: help('newsletter-new'),
          cursor: { target: help('newsletter-new'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
      ausgabe: async ({ page, settle, t }) => {
        await page.locator(help('newsletter-new')).click();
        await settle(700);
        const editor = page.locator(help('newsletter-editor'));
        const inputs = editor.locator('input');
        const texts = editor.locator('[data-block] textarea');
        await inputs.nth(0).fill(t('Neuigkeiten aus dem Studio', 'News from the studio'));
        await inputs
          .nth(1)
          .fill(t('Neue Termine und ein Blick hinter die Kulissen', 'New dates and a look behind the scenes'));
        await texts.nth(0).fill(t('Neue Termine im Dezember', 'New dates in December'));
        await texts
          .nth(1)
          .fill(
            t(
              'Ab sofort können Sie wieder Termine für ein erstes Gespräch buchen. Wir freuen uns auf Sie.',
              'You can book a first meeting with us again from today. We look forward to seeing you.',
            ),
          );
        await settle(900);
        return { highlight: editor, cursor: { target: inputs.nth(0), at: [0.6, 0.6] }, pad: 4 };
      },
      empfaenger: async ({ page, go, settle }) => {
        await go('/admin/newsletter', help('newsletter-tabs'));
        const tab = `${help('newsletter-tabs')} [data-value="readers"]`;
        await page.locator(tab).click();
        await settle(800);
        return { highlight: [tab, help('newsletter-audience')], cursor: { target: tab, at: [0.6, 0.7] }, pad: 6 };
      },
      einrichtung: async ({ page, settle }) => {
        const tab = `${help('newsletter-tabs')} [data-value="setup"]`;
        await page.locator(tab).click();
        await settle(800);
        return { highlight: [tab, help('newsletter-setup')], cursor: { target: tab, at: [0.6, 0.7] }, pad: 6 };
      },
    },
  },
  praesentation: {
    setup: store => enableModule(store, 'presentationStudio', {}),
    steps: {
      neu: async ({ go, settle }) => {
        await go('/admin/presentations', help('presentation-new'));
        await settle(600);
        return {
          highlight: help('presentation-new'),
          cursor: { target: help('presentation-new'), at: [0.7, 0.7] },
          pad: 6,
        };
      },
      anlegen: async ({ page, settle, t, language }) => {
        await page.locator(help('presentation-new')).click();
        const dialog = openDialog('presentation-new-dialog');
        await page.waitForSelector(`${dialog} [data-source="start"]`);
        // The slides speak the language of the guide.
        await page.locator(`${dialog} [data-lang="${language}"]`).click();
        const title = page.locator(`${dialog} input:not([type])`).last();
        await title.fill(t('Angebot für die Hausverwaltung', 'Proposal for the property manager'));
        await settle(700);
        return { highlight: dialog, cursor: { target: `${dialog} [data-source="start"]`, at: [0.6, 0.5] }, pad: 0 };
      },
      studio: async ({ page, settle }) => {
        await page.locator(help('presentation-create')).click();
        await page.waitForSelector(`${help('presentation-studio-frame')}[data-ready]`, { timeout: 90000 });
        await settle(2500);
        return {
          highlight: help('presentation-studio-frame'),
          cursor: { target: help('presentation-studio-frame'), at: [0.62, 0.38] },
          pad: 0,
        };
      },
      kommentare: async ({ page, settle, t }) => {
        await page.locator(help('presentation-comments')).click();
        const panel = help('presentation-comments-panel');
        await page.waitForSelector(`${panel} textarea`);
        await page
          .locator(`${panel} textarea`)
          .fill(
            t(
              'Bitte die Zahlen auf dieser Folie noch einmal prüfen.',
              'Please double-check the figures on this slide.',
            ),
          );
        await page.locator(`${panel} button[type="submit"]`).click();
        await page.waitForSelector(`${panel} article`);
        await settle(800);
        return { highlight: panel, cursor: { target: `${panel} article`, at: [0.7, 0.6] }, pad: 0 };
      },
      teilen: async ({ page, settle }) => {
        await page.locator(help('presentation-share')).click();
        await page.waitForSelector(`${help('presentation-share-panel')} form`);
        await settle(800);
        return {
          highlight: help('presentation-share-panel'),
          cursor: { target: `${help('presentation-share-panel')} form button[type="submit"]`, at: [0.5, 0.6] },
          pad: 0,
        };
      },
      herunterladen: async ({ page, settle }) => {
        await page.locator(help('presentation-share')).click();
        await settle(300);
        await page.locator(help('presentation-download')).click();
        const menu = `[role="menu"]:has(${help('presentation-download-menu')})`;
        await page.waitForSelector(menu);
        await settle(600);
        return {
          highlight: [help('presentation-download'), menu],
          cursor: { target: `${menu} [role^="menuitem"] >> nth=1`, at: [0.4, 0.6] },
          pad: 6,
        };
      },
    },
  },
  flyer: {
    setup: store => enableModule(store, 'flyerStudio', {}),
    steps: {
      neu: async ({ go, settle }) => {
        await go('/admin/flyers', help('flyer-new'));
        await settle(600);
        return { highlight: help('flyer-new'), cursor: { target: help('flyer-new'), at: [0.7, 0.7] }, pad: 6 };
      },
      vorlage: async ({ page, settle, language }) => {
        await page.locator(help('flyer-new')).click();
        const dialog = openDialog('flyer-new-dialog');
        await page.waitForSelector(`${dialog} [data-template]`);
        await page.locator(`${dialog} [data-template-language="${language}"]`).click();
        const card = page.locator(`${dialog} [data-template="angebot"]`);
        await card.scrollIntoViewIfNeeded();
        await settle(1200);
        return { highlight: dialog, cursor: { target: card, at: [0.55, 0.45] }, pad: 0 };
      },
      text: async ({ page, settle, t }) => {
        // One click on a template creates the design and opens it.
        await page.locator(`${openDialog('flyer-new-dialog')} [data-template="angebot"]`).click();
        await page.waitForSelector('[data-flyer-paper]');
        await page.evaluate(() => document.fonts.ready);
        await settle(1200);
        // The largest text of the first page is the headline.
        flyerHeadline = await page.evaluate(async () => {
          const response = await fetch(
            '/api/admin/flyers/item?id=' + encodeURIComponent(sessionStorage.getItem('ws-flyer-open') ?? ''),
            { credentials: 'same-origin' },
          );
          const { flyer } = await response.json();
          return flyer.doc.panels[0].elements
            .filter(element => element.type === 'text')
            .sort((a, b) => b.style.size - a.style.size)[0].id;
        });
        const headline = page.locator(`[data-element-id="${flyerHeadline}"]`);
        await headline.dblclick();
        await page.waitForSelector('[data-flyer-paper] [contenteditable="true"]');
        await page.keyboard.press('ControlOrMeta+a');
        await page.keyboard.type(t('Unser Angebot für den Sommer.', 'Our offer for the summer.'));
        await page.keyboard.press('Escape');
        await settle(800);
        return { highlight: headline, cursor: { target: headline, at: [0.8, 0.6] }, pad: 8 };
      },
      grafik: async ({ page, settle }) => {
        await page.locator(help('flyer-tool-graphics')).click();
        await page.waitForSelector(`${help('flyer-graphics')} [data-graphic-choice]`);
        await settle(900);
        return {
          highlight: help('flyer-graphics'),
          cursor: { target: `${help('flyer-graphics')} [data-graphic-choice]`, at: [0.6, 0.55] },
          pad: 0,
        };
      },
      position: async ({ page, settle }) => {
        await page.keyboard.press('Escape');
        await settle(300);
        // A click in the middle selects the headline (its handles sit on the corners and edges).
        await page.locator(`[data-element-id="${flyerHeadline}"]`).click();
        await settle(400);
        // On a text that was still selected the click starts typing; Escape goes one step back.
        if (await page.locator('[data-flyer-paper] [contenteditable="true"]').count()) {
          await page.keyboard.press('Escape');
          await settle(400);
        }
        await page.locator(help('flyer-tool-position')).click();
        await page.waitForSelector(help('flyer-position'));
        await settle(600);
        return { highlight: help('flyer-position'), cursor: { target: help('flyer-center'), at: [0.5, 0.6] }, pad: 6 };
      },
      pdf: async ({ page, settle }) => {
        await page.keyboard.press('Escape');
        await settle(300);
        await page.locator(help('flyer-pdf')).click();
        await page.waitForSelector(openDialog('flyer-export'));
        await settle(2200);
        return {
          highlight: openDialog('flyer-export'),
          cursor: { target: help('flyer-export-create'), at: [0.6, 0.6] },
          pad: 0,
        };
      },
    },
  },
};
