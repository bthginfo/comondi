// What happens before each screenshot of the visual guides. Keys match the guide and step ids in src/lib/help-guides.ts.
// A step receives { page, mobile, go, settle } and returns what to highlight:
//   highlight: CSS selector, Playwright locator, a list of them (their union) or a rectangle { x, y, width, height }
//   cursor:    optional pointer on a target (its centre) or { target, at: [x, y] } with fractions of the target's box
//   pad:       space around the highlight in CSS pixels (default 8)
//   zoom:      shows the picture enlarged around the highlight (1–3), for small details such as typed text
// Returning nothing skips the picture (used for steps without a phone picture). Each guide starts in a fresh copy of the
// local data, so the steps may save, publish and upload freely. A guide may name the account (`role`, default owner)
// and extra records for its copy (`records`), e.g. sample inquiries.

/** The clock of the screenshots: an ordinary office afternoon. */
export const clock = new Date('2026-11-30T14:10:00+01:00');

const heroText = 'Wir bringen Struktur in Projekte';
const typed = ' Gemeinsam mit euch.';

/** The editor on the homepage; `outline: false` hides the page structure so the preview gets more room. */
async function openEditor({ page, go, settle }, { outline = true, pageId = 'home' } = {}) {
  await go(`/admin?view=editor&page=${pageId}`, '.cms-editor .cms-preview-stage');
  await settle(1200);
  const toggle = page.locator('.cms-outline-toggle').first();
  if ((await toggle.count()) && (await toggle.getAttribute('aria-pressed')) !== String(outline)) {
    await toggle.click();
    await settle(500);
  }
}
const heroParagraph = page => page.locator('.cms-preview-stage .ws-editable-text', { hasText: heroText }).first();
/** Eva Lohmüller's portrait in the contact section of the homepage (the first figure is the planet scene). */
const portrait = page =>
  page
    .locator('.cms-preview-stage figure.ws-image-editable', { has: page.locator('img[src*="eva-lohmueller"]') })
    .first();
const sectionToolbar = page => page.locator('.cms-canvas-section-toolbar').first();
const dialog = page => page.locator('dialog[open]').last();
/** Elements the Presentation Studio names for the screenshots (`data-help`). */
const help = name => `[data-help="${name}"]`;
const overviewCard = (page, id) => page.locator(`.cms-page-overview article[data-page-id="${id}"]`).first();

/** A saved change on the homepage that is not online yet. */
async function savedChange(helpers) {
  const { page, settle } = helpers;
  await openEditor(helpers, { outline: false });
  await heroParagraph(page).click();
  await settle(300);
  await page.keyboard.press('Control+End');
  await page.keyboard.type(typed, { delay: 15 });
  await settle(300);
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await settle(300);
  await page.locator('.cms-editor-save').click();
  await page.waitForFunction(() => document.querySelector('.cms-editor-save')?.hasAttribute('disabled'));
  await settle(600);
}

/** Three made-up inquiries, relative to the clock of the screenshots. */
function sampleInquiries() {
  const at = minutes => new Date(clock.getTime() - minutes * 60000).toISOString();
  const inquiry = (id, minutes, data) => ({
    id,
    createdAt: at(minutes),
    consentAt: at(minutes),
    status: 'new',
    note: '',
    emailStatus: 'not-configured',
    phone: '',
    ...data,
  });
  const list = [
    inquiry('3b0f6c1e-8a51-4c55-9a43-0c7d5e2a1f01', 42, {
      name: 'Katrin Albers',
      email: 'k.albers@example.com',
      phone: '+49 89 2018 4410',
      subject: 'Workshop zur hybriden Zusammenarbeit',
      message:
        'Hallo Eva, hallo Sebastian,\n\nwir sind ein Entwicklungsteam mit 14 Personen in München und Ulm und arbeiten seit einem Jahr hybrid. Wir würden gern in einem zweitägigen Workshop klären, welche Abstimmungen wir vor Ort und welche wir online machen.\n\nHättet ihr im Februar Zeit für ein erstes Gespräch?\n\nViele Grüße\nKatrin Albers',
    }),
    inquiry('5d2e9a77-1c3b-4f0e-8b6d-2a9f4e1c7b02', 60 * 26, {
      name: 'Tobias Brenner',
      email: 'tobias.brenner@example.com',
      subject: 'KI im Arbeitsalltag',
      message:
        'Guten Tag, wir möchten KI-Werkzeuge im Vertrieb einführen und suchen Begleitung für die ersten Anwendungsfälle. Bitte melden Sie sich für einen Termin.',
      status: 'in-progress',
    }),
    inquiry('9a4c1b2d-6e7f-4a8b-9c0d-1e2f3a4b5c03', 60 * 24 * 4, {
      name: 'Miriam Esser',
      email: 'm.esser@example.com',
      subject: 'Outdoor Agile Survivor',
      message: 'Gibt es im Frühjahr noch freie Termine für das Outdoor-Training?',
      status: 'done',
    }),
  ];
  return Object.fromEntries(list.map(item => [`inquiries:${item.id}`, item]));
}

export const recipes = {
  'erste-schritte': {
    steps: {
      uebersicht: async ({ go, page }) => {
        await go('/admin', '.cms-dashboard');
        const status = page
          .locator('.cms-dashboard section', { has: page.getByRole('heading', { name: 'Website-Stand' }) })
          .first();
        const todo = page
          .locator('.cms-dashboard section', { has: page.getByRole('heading', { name: 'Zu erledigen' }) })
          .first();
        return { highlight: [status, page.locator('.cms-dashboard-inquiries'), todo], pad: 10 };
      },
      seiten: async ({ page }) => {
        const button = page.locator('.cms-dashboard').getByRole('button', { name: 'Seiten bearbeiten' }).first();
        return { highlight: button, cursor: { target: button, at: [0.78, 0.8] }, pad: 8 };
      },
      navigation: async () => ({
        highlight: ['#cms-admin-navigation .cms-workspace-search', '#cms-admin-navigation nav'],
        pad: 6,
      }),
      'schnell-finden': async ({ page, settle }) => {
        await page.keyboard.press('Control+k');
        await settle(400);
        await page.keyboard.type('Leistungen', { delay: 60 });
        await settle(700);
        return {
          highlight: dialog(page),
          cursor: { target: dialog(page).locator('.cms-command-results button').first(), at: [0.4, 0.62] },
          pad: 0,
        };
      },
      hilfe: async ({ page, settle }) => {
        await dialog(page).getByRole('button', { name: 'Schließen' }).first().click();
        await page.waitForSelector('dialog[open]', { state: 'detached' }).catch(() => undefined);
        await settle(500);
        const help = page.getByRole('button', { name: 'Hilfe öffnen' }).first();
        return { highlight: help, cursor: { target: help, at: [0.7, 0.78] }, pad: 8 };
      },
    },
  },

  'text-aendern': {
    steps: {
      'seite-waehlen': async ({ go, page }) => {
        await go('/admin?view=pages', '.cms-page-overview');
        const home = page.locator('.cms-page-overview [data-page-overview-home]');
        return {
          highlight: home,
          cursor: { target: home.locator('a[data-page-link]').first(), at: [0.8, 0.78] },
          pad: 6,
        };
      },
      'text-anklicken': async helpers => {
        const { page, settle } = helpers;
        await page.locator('.cms-page-overview [data-page-overview-home] a[data-page-link]').first().click();
        await page.waitForSelector('.cms-editor .cms-preview-stage');
        await settle(1200);
        const toggle = page.locator('.cms-outline-toggle').first();
        if ((await toggle.getAttribute('aria-pressed')) === 'true') {
          await toggle.click();
          await settle(500);
        }
        return { highlight: heroParagraph(page), cursor: { target: heroParagraph(page), at: [0.62, 0.7] }, pad: 10 };
      },
      tippen: async ({ page, settle }) => {
        await heroParagraph(page).click();
        await settle(300);
        await page.keyboard.press('Control+End');
        await page.keyboard.type(typed, { delay: 40 });
        await settle(700);
        return { highlight: heroParagraph(page), pad: 12, zoom: 2 };
      },
      speichern: async () => ({
        highlight: '.cms-editor-save',
        cursor: { target: '.cms-editor-save', at: [0.72, 0.78] },
        pad: 6,
      }),
      rueckgaengig: async ({ page, settle }) => {
        // The typed text joins the undo history once the text field loses the focus.
        await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
        await settle(500);
        return {
          highlight: '.cms-history-buttons',
          cursor: { target: '.cms-history-buttons button:first-child', at: [0.72, 0.78] },
          pad: 6,
        };
      },
    },
  },

  'bild-austauschen': {
    steps: {
      'bild-bearbeiten': async helpers => {
        const { page, settle } = helpers;
        await openEditor(helpers, { outline: false });
        const figure = portrait(page);
        await figure.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(600);
        await figure.hover();
        await settle(400);
        return {
          highlight: figure,
          cursor: { target: figure.locator('.ws-image-edit-button'), at: [0.4, 0.62] },
          pad: 6,
        };
      },
      mediathek: async ({ page, settle }) => {
        await portrait(page)
          .locator('.ws-image-edit-button')
          .evaluate(element => element.click());
        await settle(800);
        const heading = dialog(page).getByText('Aus der Mediathek auswählen', { exact: true });
        await heading.evaluate(element => element.scrollIntoView({ block: 'start' }));
        await settle(400);
        const grid = heading.locator('xpath=following-sibling::*[1]');
        const box = await dialog(page).boundingBox();
        const top = (await heading.boundingBox()).y;
        // The pointer rests on the current photo; a click on another one would replace it at once.
        return {
          highlight: { x: box.x + 18, y: top - 10, width: box.width - 36, height: box.y + box.height - top - 8 },
          cursor: { target: grid.locator('button[aria-pressed="true"]').first(), at: [0.6, 0.55] },
          pad: 0,
        };
      },
      hochladen: async ({ page, settle }) => {
        const upload = dialog(page)
          .getByRole('button', { name: /Neues Bild hochladen/ })
          .first();
        await upload.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(400);
        const row = upload.locator('xpath=..');
        return { highlight: row, cursor: { target: upload, at: [0.72, 0.78] }, pad: 8 };
      },
      ausschnitt: async ({ page, settle }) => {
        const settings = dialog(page).locator('.ws-image-settings');
        await settings.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(400);
        return {
          highlight: settings,
          cursor: { target: settings.locator('.ws-position-grid button').nth(1), at: [0.5, 0.55] },
          pad: 8,
        };
      },
      beschreibung: async ({ page, settle }) => {
        const input = dialog(page).getByRole('textbox').first();
        await input.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await input.fill('Eva Lohmüller, Geschäftsführerin von co:mondi');
        await settle(400);
        const field = input.locator('xpath=ancestor::*[self::label or self::div][1]');
        return { highlight: field, cursor: { target: input, at: [0.7, 0.6] }, pad: 8 };
      },
      speichern: async ({ page, settle }) => {
        await dialog(page)
          .getByRole('button', { name: /Übernehmen/ })
          .click();
        await settle(800);
        await portrait(page).evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(600);
        return { highlight: '.cms-editor-save', cursor: { target: '.cms-editor-save', at: [0.72, 0.78] }, pad: 6 };
      },
    },
  },

  abschnitte: {
    steps: {
      aufbau: async helpers => {
        await openEditor(helpers, { outline: true });
        return { highlight: '.cms-outline', pad: 4 };
      },
      hinzufuegen: async ({ page }) => {
        const toolbar = sectionToolbar(page);
        return {
          highlight: toolbar,
          cursor: { target: toolbar.getByRole('button', { name: 'Danach' }), at: [0.72, 0.78] },
          pad: 6,
        };
      },
      bibliothek: async ({ page, settle }) => {
        await sectionToolbar(page).getByRole('button', { name: 'Danach' }).click();
        await settle(800);
        const category = dialog(page)
          .locator('.cms-library-filters button', { hasText: /^co:mondi$/ })
          .first();
        await category.click();
        await settle(500);
        return { highlight: dialog(page), cursor: { target: category, at: [0.6, 0.7] }, pad: 0 };
      },
      verschieben: async ({ page, settle }) => {
        await page.keyboard.press('Escape');
        await settle(600);
        const row = page.locator('.cms-outline li').nth(2);
        const arrows = row.locator('.cms-section-row-actions button');
        return {
          highlight: [arrows.nth(1), arrows.nth(2)],
          cursor: { target: arrows.nth(2), at: [0.55, 0.62] },
          pad: 6,
        };
      },
      ausblenden: async ({ page, settle }) => {
        const row = page.locator('.cms-outline li').nth(2);
        await row.locator('.cms-section-row-actions button').first().click();
        await settle(600);
        return {
          highlight: row,
          cursor: { target: row.locator('.cms-section-row-actions button').first(), at: [0.55, 0.62] },
          pad: 4,
        };
      },
      entfernen: async ({ page, settle }) => {
        await page.locator('.cms-outline .cms-section-select').nth(1).click();
        await settle(900);
        await page.locator('.cms-inspector').getByRole('button', { name: 'Abschnitt entfernen' }).first().click();
        await settle(600);
        return {
          highlight: dialog(page),
          cursor: { target: dialog(page).getByRole('button', { name: 'Abschnitt entfernen' }), at: [0.72, 0.78] },
          pad: 0,
        };
      },
    },
  },

  'neue-seite': {
    steps: {
      neu: async ({ go, page }) => {
        await go('/admin?view=pages', '.cms-page-overview');
        const create = page.locator('.cms-page-overview header').getByRole('button', { name: 'Neue Seite' });
        return { highlight: create, cursor: { target: create, at: [0.72, 0.78] }, pad: 8 };
      },
      unterseite: async ({ page, settle }) => {
        const card = overviewCard(page, 'leistungen');
        await card.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(400);
        await card.locator('button[aria-haspopup="menu"]').click();
        await settle(500);
        const item = page.getByRole('menuitem', { name: 'Unterseite anlegen' });
        return { highlight: [card, card.locator('[role="menu"]')], cursor: { target: item, at: [0.55, 0.62] }, pad: 6 };
      },
      angaben: async ({ page, settle }) => {
        await page.getByRole('menuitem', { name: 'Unterseite anlegen' }).click();
        await settle(700);
        const name = dialog(page).getByRole('textbox').first();
        await name.pressSequentially('Teamworkshops', { delay: 50 });
        await settle(500);
        return {
          highlight: dialog(page),
          cursor: { target: dialog(page).getByRole('button', { name: 'Seite anlegen' }), at: [0.72, 0.78] },
          pad: 0,
        };
      },
      seo: async ({ page, settle }) => {
        await dialog(page).getByRole('button', { name: 'Seite anlegen' }).click();
        await page.waitForSelector('.cms-editor .cms-preview-stage');
        await settle(1200);
        const inspector = page.locator('.cms-inspector').first();
        const field = label => inspector.getByLabel(label, { exact: true }).first();
        const heading = inspector.getByText('Suchmaschinen', { exact: true }).first();
        await heading.evaluate(element => element.scrollIntoView({ block: 'start' }));
        await settle(400);
        await field('SEO-Titel').fill('Teamworkshops für hybride Zusammenarbeit | co:mondi');
        await field('Seitenbeschreibung').fill(
          'Zwei Tage, die euer Team in der hybriden Zusammenarbeit voranbringen: Abstimmungen klären, Werkzeuge wählen, Regeln vereinbaren.',
        );
        await settle(500);
        const box = name => field(name).locator('xpath=ancestor::*[contains(@class, "cms-field")][1]');
        return {
          highlight: [heading, box('SEO-Titel'), box('Seitenbeschreibung')],
          cursor: { target: field('Seitenbeschreibung'), at: [0.7, 0.4] },
          pad: 8,
        };
      },
      uebersicht: async ({ page, settle }) => {
        await page.locator('.cms-editor-save').click();
        await page.waitForFunction(() => document.querySelector('.cms-editor-save')?.hasAttribute('disabled'));
        await settle(600);
        await page.locator('.cms-editor-all-pages').first().click();
        await page.waitForSelector('.cms-page-overview');
        await settle(900);
        const card = page
          .locator('.cms-page-overview article', { has: page.locator('p', { hasText: '/leistungen/teamworkshops' }) })
          .first();
        await card.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(500);
        return { highlight: card, cursor: { target: card.locator('a[data-page-link]'), at: [0.5, 0.7] }, pad: 6 };
      },
    },
  },

  veroeffentlichen: {
    steps: {
      stand: async helpers => {
        const { page, go } = helpers;
        await savedChange(helpers);
        await go('/admin?view=pages', '.cms-page-overview');
        const filters = page.locator('[aria-label="Seiten filtern"]');
        const bar = page
          .locator('.cms-page-overview [role="status"]')
          .filter({ hasText: 'Gespeicherte Änderungen' })
          .first();
        return {
          highlight: [bar, filters],
          cursor: { target: filters.getByRole('button', { name: /Mit Änderungen/ }), at: [0.75, 0.78] },
        };
      },
      karte: async ({ page, settle }) => {
        await page
          .locator('[aria-label="Seiten filtern"]')
          .getByRole('button', { name: /Mit Änderungen/ })
          .click();
        await settle(600);
        const home = page.locator('.cms-page-overview [data-page-overview-home]');
        return {
          highlight: home,
          cursor: { target: home.locator('a[data-page-link]').first(), at: [0.75, 0.78] },
          pad: 6,
        };
      },
      vorschau: async ({ page, settle }) => {
        await page.locator('.cms-page-overview [data-page-overview-home] a[data-page-link]').first().click();
        await page.waitForSelector('.cms-editor .cms-preview-stage');
        await settle(1200);
        await page.getByRole('button', { name: 'Smartphone-Vorschau' }).first().click();
        await settle(1200);
        return {
          highlight: '.cms-device-switch',
          cursor: { target: page.getByRole('button', { name: 'Smartphone-Vorschau' }).first(), at: [0.72, 0.78] },
          pad: 6,
        };
      },
      veroeffentlichen: async () => ({
        highlight: '.cms-editor-publish',
        cursor: { target: '.cms-editor-publish', at: [0.72, 0.78] },
        pad: 6,
      }),
      pruefen: async ({ page, settle }) => {
        await page.locator('.cms-editor-publish').click();
        await page.waitForSelector('dialog[open] .cms-publication-review');
        await settle(900);
        const change = page.locator('dialog[open] .cms-publication-review details').first();
        return {
          highlight: change,
          cursor: { target: dialog(page).getByRole('button', { name: 'Jetzt veröffentlichen' }), at: [0.72, 0.78] },
        };
      },
      versionen: async ({ page, settle }) => {
        await dialog(page).getByRole('button', { name: 'Jetzt veröffentlichen' }).click();
        await page.waitForSelector('dialog[open] .cms-publication-review', { state: 'detached' });
        await settle(800);
        await page.getByRole('button', { name: 'Desktop-Vorschau' }).first().click();
        await settle(500);
        await page.locator('button[title="Versionen"]').first().click();
        await settle(800);
        const list = page.locator('dialog[open] .cms-revision-list');
        const entry = list.locator('> *').first();
        return {
          highlight: entry,
          cursor: { target: entry.getByRole('button', { name: 'Wiederherstellen' }), at: [0.72, 0.78] },
        };
      },
    },
  },

  medien: {
    steps: {
      hochladen: async ({ go, page }) => {
        await go('/admin?view=media', '.cms-upload');
        return {
          highlight: '.cms-upload',
          cursor: {
            target: page.locator('.cms-upload').getByRole('button', { name: /Dateien auswählen/ }),
            at: [0.78, 0.78],
          },
        };
      },
      suchen: async ({ page, settle }) => {
        const search = page.getByPlaceholder('Dateien durchsuchen …').first();
        await search.pressSequentially('eva', { delay: 60 });
        await settle(700);
        const tile = page.locator('.cms-media-tile').first();
        return { highlight: [search, tile], cursor: { target: tile, at: [0.55, 0.45] } };
      },
      beschreiben: async ({ page, settle }) => {
        await page.locator('.cms-media-tile').first().click();
        await settle(800);
        const field = dialog(page).locator('.cms-field', { hasText: 'Bildbeschreibung' }).first();
        await field.locator('input').fill('Eva Lohmüller im Gespräch');
        await settle(300);
        return { highlight: field, cursor: { target: field.locator('input'), at: [0.72, 0.55] } };
      },
      fokus: async ({ page, settle }) => {
        const focus = dialog(page).locator('.cms-focus-control');
        await focus.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(400);
        return {
          highlight: focus,
          cursor: { target: focus.locator('.cms-focus-grid button').nth(1), at: [0.5, 0.55] },
        };
      },
      verwendung: async ({ page, settle }) => {
        const usage = dialog(page).locator('.cms-media-usage');
        await usage.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(400);
        return { highlight: usage };
      },
      speichern: async ({ page }) => {
        const save = dialog(page).getByRole('button', { name: 'Speichern', exact: true });
        return { highlight: save, cursor: { target: save, at: [0.72, 0.78] }, pad: 6 };
      },
    },
  },

  anfragen: {
    records: sampleInquiries,
    steps: {
      liste: async ({ go, page }) => {
        await go('/admin?view=inquiries', '.cms-inquiries-page');
        const row = page.locator('.cms-inquiry-row').first();
        return { highlight: '.cms-inbox-list', cursor: { target: row, at: [0.6, 0.5] }, pad: 4 };
      },
      oeffnen: async ({ page, settle }) => {
        await page.locator('.cms-inquiry-row').first().click();
        await settle(700);
        return { highlight: ['.cms-inquiry-detail-header', '.cms-inquiry-message'], pad: 2 };
      },
      antworten: async ({ page }) => {
        const reply = page.getByRole('link', { name: 'Per E-Mail antworten' });
        return { highlight: reply, cursor: { target: reply, at: [0.72, 0.78] }, pad: 6 };
      },
      status: async ({ page, settle }) => {
        const select = page.locator('.cms-inquiries-page').getByLabel('Bearbeitungsstatus');
        await select.selectOption({ label: 'In Bearbeitung' });
        await settle(800);
        await select.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(300);
        const field = select.locator('xpath=ancestor::*[contains(@class, "cms-field")][1]');
        return { highlight: (await field.count()) ? field : select, cursor: { target: select, at: [0.7, 0.6] } };
      },
      notiz: async ({ page, settle }) => {
        const note = page.locator('.cms-inquiries-page textarea').first();
        await note.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await note.fill('Rückruf am Montag vereinbart. Termin für das Vorgespräch im Februar vorschlagen.');
        await settle(400);
        const save = page.getByRole('button', { name: 'Notiz speichern' });
        return { highlight: [note, save], cursor: { target: save, at: [0.72, 0.78] } };
      },
    },
  },

  praesentation: {
    // The copy switches the Presentation Studio on, whatever the local data say.
    setup: data => {
      for (const side of ['draft', 'published']) {
        const config = data.state[side].config;
        config.modules = { ...config.modules, presentationStudio: { enabled: true } };
      }
    },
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
      anlegen: async ({ page, settle }) => {
        await page.locator(help('presentation-new')).click();
        const dialog = `${help('presentation-new-dialog')}[open]`;
        await page.waitForSelector(`${dialog} [data-source="start"]`);
        await page.locator(`${dialog} [data-source="start"]`).click();
        await page.locator(`${dialog} input:not([type])`).last().fill('Erstgespräch Vier Welten');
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
      kommentare: async ({ page, settle }) => {
        await page.locator(help('presentation-comments')).click();
        const panel = help('presentation-comments-panel');
        await page.waitForSelector(`${panel} textarea`);
        await page.locator(`${panel} textarea`).fill('Bitte die Texte dieser Folie mit der Website abgleichen.');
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
        await page.waitForSelector(help('presentation-download-menu'));
        await settle(600);
        return {
          highlight: [help('presentation-download'), help('presentation-download-menu')],
          cursor: { target: `${help('presentation-download-menu')} button >> nth=1`, at: [0.4, 0.6] },
          pad: 6,
        };
      },
    },
  },
  profil: {
    role: 'editor',
    steps: {
      oeffnen: async ({ go, page, settle }) => {
        await go('/admin?view=pages', '.cms-page-overview');
        const group = page.locator('#cms-admin-navigation nav button[aria-expanded="false"]', {
          hasText: 'Einstellungen & Hilfe',
        });
        if (await group.count()) {
          await group.first().click();
          await settle(400);
        }
        return {
          highlight: '[data-admin-view="account"]',
          cursor: { target: '[data-admin-view="account"]', at: [0.5, 0.62] },
          pad: 6,
        };
      },
      passwort: async ({ page, settle }) => {
        await page.locator('[data-admin-view="account"]').click();
        await settle(900);
        const card = page
          .locator('#cms-main form, #cms-main section', { has: page.getByRole('button', { name: 'Passwort ändern' }) })
          .first();
        return { highlight: card, cursor: { target: card.locator('input').nth(1), at: [0.5, 0.55] }, pad: 4 };
      },
      darstellung: async ({ page, settle }) => {
        const group = page.getByRole('radiogroup').first();
        await group.evaluate(element => element.scrollIntoView({ block: 'center' }));
        await settle(400);
        const card = group.locator('xpath=ancestor::*[.//h2 or .//h3][1]');
        return {
          highlight: card,
          cursor: { target: group.getByRole('radio', { name: /Dunkel/ }), at: [0.72, 0.78] },
          pad: 4,
        };
      },
      sprache: async ({ page, settle }) => {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.locator('#cms-main').evaluate(element => element.scrollTo?.(0, 0));
        await settle(400);
        const toggle = page.locator('.cms-language-switch').first();
        return {
          highlight: toggle,
          cursor: { target: toggle.getByRole('button', { name: 'EN' }), at: [0.6, 0.78] },
          pad: 6,
        };
      },
    },
  },
};
