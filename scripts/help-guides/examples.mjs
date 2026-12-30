// Fictitious contents for the pictures of the Help guides: posts, products, orders, appointments, table bookings, a menu
// and a newsletter, so that no picture shows an empty area. They are written into the throw-away copy only
// (sandbox.mjs). Every person ends in „Beispiel“ or writes from example.com; what a website already has stays as it is.
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';

const DAY = 86400000;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 3600000).toISOString();
const sides = ['draft', 'published'];

/** The next open day (1), the one after it (2) and so on, as YYYY-MM-DD: no weekend, no day around Christmas or New Year. */
export function workday(count) {
  const date = new Date();
  const closed = ['12-24', '12-25', '12-26', '12-31', '01-01'];
  for (let open = 0; open < count;) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (![0, 6].includes(date.getUTCDay()) && !closed.includes(date.toISOString().slice(5, 10))) open++;
  }
  return date.toISOString().slice(0, 10);
}

/** An instant for a day and a time in Berlin. */
function berlin(day, time) {
  const zone = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Berlin', timeZoneName: 'longOffset' })
    .formatToParts(new Date(`${day}T12:00:00Z`))
    .find(part => part.type === 'timeZoneName')
    .value.slice(3);
  return new Date(`${day}T${time}:00${zone || 'Z'}`).toISOString();
}

/** A wide picture of the website: from the copy, else from the pictures a new project starts with. */
function picture(store, index) {
  const kept = Object.entries(store.records)
    .filter(([key]) => key.startsWith('media:'))
    .map(([, asset]) => asset);
  const all = kept.length
    ? kept
    : JSON.parse(readFileSync(new URL('../../src/data/media.json', import.meta.url), 'utf8'));
  const wide = all.filter(asset => asset.type?.startsWith('image/') && asset.width > asset.height * 1.4);
  const asset = wide.at(index % Math.max(1, wide.length));
  return (
    asset && {
      src: asset.url,
      alt: asset.alt || asset.name,
      position: '50% 50%',
      width: asset.width,
      height: asset.height,
    }
  );
}

/** One changed text on the homepage that is saved but not online yet. */
export function waitingChange(store, sentence) {
  store.state.draft = structuredClone(store.state.draft);
  const home = store.state.draft.pages.find(page => page.slug === '') ?? store.state.draft.pages[0];
  const section = home.sections.find(entry => entry.content.text?.length > 40);
  if (section) section.content.text += ' ' + sentence;
}

/** Three posts that are ready and one in progress; the blog itself stays switched as it is. */
export function examplePosts(store, t) {
  const text = [
    [
      t('Was ein erstes Gespräch klärt', 'What a first meeting settles'),
      t(
        'Drei Fragen genügen, damit beide Seiten wissen, ob es passt.',
        'Three questions are enough for both sides to know whether it is a match.',
      ),
    ],
    [
      t('Gute Bilder für Ihre Website', 'Good pictures for your website'),
      t(
        'Tageslicht, ein ruhiger Hintergrund und ein Motiv, das Ihre Arbeit zeigt.',
        'Daylight, a calm background and a subject that shows your work.',
      ),
    ],
    [
      t('So bleibt Ihre Website aktuell', 'How to keep your website up to date'),
      t('Zehn Minuten in der Woche reichen für die wichtigsten Seiten.', 'Ten minutes a week cover the main pages.'),
    ],
    [
      t('Unsere Werkstatt im Winter', 'Our workshop in winter'),
      t('Ein Blick auf die Tage, an denen Neues entsteht.', 'A look at the days on which new things are made.'),
    ],
  ];
  const design = store.state.draft.pages
    .flatMap(page => page.sections)
    .find((section, index, all) => section.type === 'richtext' || index === all.length - 1).design;
  const posts = text.map(([title, excerpt], index) => ({
    id: randomUUID(),
    slug: `beispiel-${index + 1}`,
    title,
    excerpt,
    author: 'Alex Beispiel',
    date: ago(9 + index * 13).slice(0, 10),
    updatedAt: ago(index === 3 ? 1 : 9 + index * 13),
    status: index === 3 ? 'draft' : 'published',
    cover: picture(store, [2, 5, 4, 6][index]),
    sections: [
      {
        id: randomUUID(),
        type: 'richtext',
        name: 'Textabsatz',
        visible: true,
        content: { heading: '', text: excerpt },
        design: structuredClone(design),
      },
    ],
    seo: { title: '', description: '' },
  }));
  for (const side of sides)
    if (!store.state[side].posts?.length)
      store.state[side].posts = structuredClone(side === 'draft' ? posts : posts.slice(0, 3));
}

/** Three products and three orders: two wait for the parcel, one is on its way. */
export function exampleShop(store, t) {
  const product = (id, title, description, priceCents, stock, image) => ({
    id,
    slug: id,
    title,
    description,
    kind: 'physical',
    priceCents,
    stock,
    active: true,
    image: picture(store, image),
  });
  const products = [
    product(
      'beispiel-druck',
      t('Kunstdruck „Relief“', 'Art print “Relief”'),
      t('Auf festem Papier, 40 × 50 cm.', 'On heavy paper, 40 × 50 cm.'),
      3900,
      20,
      3,
    ),
    product(
      'beispiel-heft',
      t('Notizheft, liniert', 'Notebook, lined'),
      t('Fadengeheftet, 96 Seiten.', 'Thread-bound, 96 pages.'),
      1400,
      40,
      4,
    ),
    product(
      'beispiel-glas',
      t('Briefbeschwerer aus Glas', 'Glass paperweight'),
      t('Von Hand geschliffen, jedes Stück ist anders.', 'Ground by hand, each piece is different.'),
      5200,
      12,
      5,
    ),
  ];
  for (const side of sides) {
    const modules = (store.state[side].config.modules ??= {});
    modules.commerce ??= { enabled: false, currency: 'EUR', shippingCents: 490, products: structuredClone(products) };
  }
  const order = (name, email, age, lines, extra = {}) => {
    const items = lines.map(([index, quantity]) => ({
      productId: products[index].id,
      title: products[index].title,
      kind: 'physical',
      quantity,
      unitPriceCents: products[index].priceCents,
    }));
    const subtotalCents = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
    return {
      id: randomUUID(),
      requestKey: randomUUID(),
      requestDigest: randomBytes(32).toString('hex'),
      createdAt: age,
      paidAt: age,
      expiresAt: age,
      status: 'paid',
      currency: 'EUR',
      items,
      subtotalCents,
      shippingCents: 490,
      totalCents: subtotalCents + 490,
      email,
      shipping: { name, address: { line1: 'Beispielweg 4', postal_code: '12345', city: 'Musterstadt', country: 'DE' } },
      fulfillment: 'pending',
      mail: { status: 'sent', kind: 'paid', attempts: 1 },
      grants: [],
      ...extra,
    };
  };
  store.records['commerce:state'] = {
    orders: [
      order('Lena Beispiel', 'lena.beispiel@example.com', ago(0, 3), [[0, 1]]),
      order('Jonas Beispiel', 'jonas.beispiel@example.com', ago(1, 2), [
        [1, 2],
        [2, 1],
      ]),
      order('Mira Beispiel', 'mira.beispiel@example.com', ago(4), [[1, 3]], {
        fulfillment: 'fulfilled',
        fulfilledAt: ago(3),
      }),
    ],
    events: {},
  };
}

/** Free and booked times on the next two working days; one booking is new. */
export function exampleAppointments(store, language) {
  const days = [workday(1), workday(2)];
  const slot = (day, time, minutes = 30) => ({ id: randomUUID(), start: berlin(day, time), minutes });
  // A booked time is no longer among the open ones.
  const slots = [
    slot(days[0], '09:00'),
    slot(days[0], '11:30'),
    slot(days[0], '15:00'),
    slot(days[1], '09:00'),
    slot(days[1], '14:00'),
  ];
  const booking = (entry, name, age, unread) => ({
    id: randomUUID(),
    slot: entry,
    name,
    email: name.toLowerCase().replace(' ', '.') + '@example.com',
    language,
    createdAt: ago(age),
    updatedAt: ago(age),
    status: 'confirmed',
    version: 1,
    unread,
    tokenHash: randomBytes(32).toString('hex'),
    delivery: { guest: 'unconfigured', host: 'unconfigured' },
  });
  store.records['consultations:main'] = {
    slots,
    bookings: [
      booking(slot(days[0], '10:00', 45), 'Jonas Beispiel', 2, false),
      booking(slot(days[0], '13:30', 45), 'Lena Beispiel', 0, true),
      booking(slot(days[1], '10:00', 45), 'Mira Beispiel', 1, false),
    ],
  };
}

/** Three agreed tables on the next working day, within the times of the settings. */
export function exampleReservations(store, t) {
  const { settings } = store.state.published.config.modules.reservations;
  const day = workday(1);
  const weekday = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(day + 'T12:00:00Z').getUTCDay()];
  const window = settings.windows.find(entry => entry.day === weekday);
  const tables = settings.tables.filter(table => table.active);
  if (!window || !tables.length) return;
  const [hours, minutes] = window.start.split(':').map(Number);
  const at = later => {
    const total = hours * 60 + minutes + later;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };
  const booking = (table, later, name, party) => ({
    id: randomUUID(),
    date: day,
    time: at(later),
    party: Math.min(party, table.capacity),
    name,
    email: name.toLowerCase().replaceAll(' ', '.') + '@example.com',
    note: '',
    tableId: table.id,
    tableName: table.name,
    duration: window.duration,
    status: 'confirmed',
    createdAt: ago(2),
    holdUntil: ago(1),
    version: 2,
    decidedAt: ago(1),
    delivery: { status: 'sent', at: ago(1) },
  });
  store.records['reservations-by-date:' + day] = {
    bookings: [
      booking(tables.at(-1), 30, t('Familie Beispiel', 'Mira Beispiel'), 5),
      booking(tables[0], 60, 'Jonas Beispiel', 2),
    ],
  };
}

/** A short menu; the guide adds a category of its own. */
export function exampleMenu(t) {
  const item = (name, description, cents, featured = false) => ({
    id: randomUUID(),
    name,
    description,
    details: '',
    visible: true,
    featured,
    prices: [{ id: randomUUID(), label: '', cents }],
  });
  const category = (name, items) => ({ id: randomUUID(), name, description: '', visible: true, items });
  return [
    category(t('Vorspeisen', 'Starters'), [
      item(
        t('Kürbissuppe', 'Pumpkin soup'),
        t('Mit gerösteten Kernen und Kräuteröl', 'With toasted seeds and herb oil'),
        750,
      ),
      item(
        t('Rote-Bete-Carpaccio', 'Beetroot carpaccio'),
        t('Mit Ziegenkäse und Walnüssen', 'With goat cheese and walnuts'),
        950,
      ),
    ]),
    category(t('Hauptgerichte', 'Mains'), [
      item(
        t('Pilzrisotto', 'Mushroom risotto'),
        t('Mit Bergkäse und Petersilie', 'With mountain cheese and parsley'),
        1650,
        true,
      ),
      item(
        t('Gebratene Forelle', 'Pan-fried trout'),
        t('Mit Butterkartoffeln und Gurkensalat', 'With buttered potatoes and cucumber salad'),
        2150,
      ),
    ]),
  ];
}

/** Five readers in two groups, one sent issue and one in progress. */
export function exampleNewsletter(store, t, language) {
  const groups = [t('Stammkunden', 'Regular customers'), t('Veranstaltungen', 'Events')].map((name, index) => ({
    id: randomUUID(),
    revision: 1,
    name,
    public: index === 1,
  }));
  const readers = [
    ['lena.beispiel', [0, 1], 40],
    ['jonas.beispiel', [0], 33],
    ['mira.beispiel', [1], 21],
    ['familie.beispiel', [0], 12],
    ['alex.beispiel', [1], 3],
  ].map(([name, member, age]) => ({
    id: randomUUID(),
    email: name + '@example.com',
    revision: 1,
    status: 'confirmed',
    groupIds: member.map(index => groups[index].id),
    consent: {
      id: randomUUID(),
      copy: t('Ich möchte den Newsletter per E-Mail erhalten.', 'I’d like to receive the newsletter by email.'),
      version: `newsletter-${language}-v1`,
      source: '/kontakt',
      requestedAt: ago(age),
      confirmedAt: ago(age),
    },
    unsubscribeKey: randomBytes(32).toString('hex'),
  }));
  const design = {
    accent: '#183247',
    background: '#efede8',
    paper: '#ffffff',
    ink: '#182530',
    font: 'modern',
    radius: 'soft',
  };
  const cover = picture(store, 5);
  const issue = (subject, body, extra) => ({
    id: randomUUID(),
    revision: 1,
    subject,
    preview: body,
    design,
    blocks: [
      { id: randomUUID(), type: 'text', heading: subject, body },
      ...(cover ? [{ id: randomUUID(), type: 'image', src: cover.src, alt: cover.alt }] : []),
      { id: randomUUID(), type: 'button', label: t('Termin vereinbaren', 'Arrange a meeting'), href: '/kontakt' },
    ],
    groupIds: [],
    tagLinks: false,
    deliveries: [],
    ...extra,
  });
  store.records['newsletter:workspace'] = {
    settings: { revision: 1, enabled: true, everEnabled: true, provider: t('Beispiel-Versand', 'Example Mail') },
    groups,
    subscribers: readers,
    campaigns: [
      issue(
        t('Offene Werkstatt im Januar', 'Open workshop in January'),
        t('An drei Abenden zeigen wir, woran wir arbeiten.', 'On three evenings we show what we are working on.'),
        { status: 'draft', updatedAt: ago(1) },
      ),
      issue(
        t('Neues aus dem Studio', 'News from the studio'),
        t('Was im Herbst entstanden ist und was als Nächstes kommt.', 'What we made in autumn and what comes next.'),
        {
          status: 'finished',
          updatedAt: ago(20),
          queuedAt: ago(20),
          deliveries: readers.slice(0, 3).map(reader => ({
            subscriberId: reader.id,
            consentId: reader.consent.id,
            status: 'sent',
            at: ago(20),
          })),
        },
      ),
    ],
    days: {},
  };
}
