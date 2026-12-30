const marbledRecord = {
  src: '/media/example/signalpressung.webp',
  alt: 'Schwarzgelb marmorierte Schallplatte mit gelbem Mittellabel und glänzenden Rillen.',
  position: '50% 50%',
  width: 1100,
  height: 1100,
};
const liveSet = {
  src: '/media/example/schalthalle-set.webp',
  alt: 'Eine Hand am Patchfeld des Synthesizers, dahinter ein Schlagzeug im gelben Bühnenlicht.',
  position: '50% 50%',
  width: 1240,
  height: 827,
};
const loopPoster = {
  src: '/media/example/tiefer-takt.webp',
  alt: 'Zwei ineinander verdrehte, signalgelbe Klangspulen auf schwarzem Grund.',
  position: '50% 50%',
  width: 960,
  height: 960,
};

const concerts = [
  {
    slug: 'tiefer-takt',
    title: 'Tiefer Takt',
    day: '16.01.',
    start: '21:00',
    doors: '20:00',
    billing: 'Sela Kern + Jaro Voss',
    genre: 'Modular-Dub & Live-Drums',
    text: 'Sela Kern baut aus kurzen Bassläufen lange Echos. Jaro Voss antwortet mit trockenem Schlagzeug. Nach ihren Solosets spielen beide gemeinsam.',
    sets: [
      ['21:00', 'Sela Kern', 'Analoger Dub am modularen Synthesizer.'],
      ['21:45', 'Jaro Voss', 'Ein Schlagzeug, vier Kontaktmikrofone und ein Bandecho.'],
      ['22:30', 'Kern / Voss', 'Gemeinsames Set bis 23:15 Uhr.'],
    ],
  },
  {
    slug: 'rauschwerk',
    title: 'Rauschwerk',
    day: '23.01.',
    start: '20:30',
    doors: '19:30',
    billing: 'Rina Vale + Olo',
    genre: 'Tape-Loops & Bass',
    text: 'Rina Vale schickt Fundstücke von alten Kassetten durch zwei Bandmaschinen. Olo setzt mit tiefen Bässen ein und zieht die Schleifen auf die Tanzfläche.',
    sets: [
      ['20:30', 'Rina Vale', 'Kassettencollagen und geloopte Stimmen.'],
      ['21:30', 'Olo', 'Bass und Drumcomputer bis 22:45 Uhr.'],
    ],
  },
  {
    slug: 'feldlinien',
    title: 'Feldlinien',
    day: '30.01.',
    start: '20:00',
    doors: '19:00',
    billing: 'Mira Senn + Tess Arno',
    genre: 'Klangkunst & Cello',
    text: 'Mira Senn bringt Aufnahmen aus Kiesgruben und von Bahndämmen mit. Tess Arnos präpariertes Cello fügt sich zwischen Wind und Metall.',
    sets: [
      ['20:00', 'Mira Senn', 'Eine Hörstrecke aus Feldaufnahmen.'],
      ['21:00', 'Tess Arno', 'Soloset für Cello, Effektpedale und Zuspielungen bis 22:00 Uhr.'],
    ],
  },
];

export function compose(content, brief) {
  const home = content.pages.find(page => page.slug === '');
  const legal = content.pages.filter(page => ['impressum', 'datenschutz'].includes(page.slug));
  const base = {
    ...home.sections[0].design,
    headingTypeface: 'oswald',
    spacing: 'compact',
    radius: 0,
    animation: 'none',
    theme: 'light',
    width: 'wide',
    heroLayout: 'split',
    imageSide: 'right',
  };
  const section = (id, type, name, copy, design = {}) => ({
    id,
    type,
    name,
    visible: true,
    content: copy,
    design: { ...base, ...design },
  });
  const siteName = brief.projectName;
  const page = (slug, title, description, sections) => ({
    slug,
    id: 'nachtfunk-' + slug,
    title,
    locale: 'de',
    seo: { title: title + ' | ' + siteName, description },
    sections,
  });
  const navigation = [
    { label: 'Programm', href: '/#spielplan' },
    { label: 'Spielort', href: '/spielort' },
  ];
  Object.assign(content.config, {
    // style.css belongs to this design, whatever design the profile starts with.
    designVariant: 1,
    name: siteName,
    tagline: 'Live-Elektronik in Leipzig',
    navigation,
    phone: brief.phone || '',
    legalName: brief.legalName || siteName,
    footerText: 'Elektronische Live-Musik in der Schalthalle Leipzig.',
    openingHours: [],
  });
  Object.assign(content.config.theme, { ...brief.colors, font: 'dm-sans', radius: 0 });
  Object.assign(content.config.footer, {
    brandText: siteName,
    ctaLabel: 'Spielplan öffnen',
    ctaHref: '/#spielplan',
    showAddress: false,
    showHours: false,
    showContact: false,
    navigationHeading: 'Zur Reihe',
    columns: [{ id: 'programm', title: 'Zur Reihe', links: navigation }],
  });
  const first = concerts[0];
  home.title = 'Programm';
  home.seo = {
    title: siteName + ' – Live-Elektronik in Leipzig',
    description: 'Drei Konzertabende in der Schalthalle Leipzig. Line-up, Einlass und Spielzeiten im Januar 2027.',
    image: marbledRecord.src,
  };
  home.sections = [
    section(
      'nf-auftakt',
      'showcase-hero',
      'Plattenhülle und optische Partitur',
      {
        heading: brief.hero.heading,
        subheading: 'Nächstes Konzert   /   Sa. 16.01.27',
        text: brief.hero.text,
        image: { ...marbledRecord },
        caption: 'Schalthalle Leipzig   /   Beginn 21:00 Uhr',
        primaryLabel: 'Zum Konzert',
        primaryHref: '/' + first.slug,
        secondaryLabel: 'Alle Termine',
        secondaryHref: '#spielplan',
      },
      { theme: 'dark' },
    ),
    {
      ...section('nf-spielplan', 'editorial-index', 'Spielplan', {
        heading: 'Spielplan',
        text: 'Januar 2027   /   Leipzig',
        items: concerts.map(show => ({
          id: 'termin-' + show.slug,
          meta: show.day + '\n' + show.start + ' Uhr',
          title: show.title,
          text: show.billing + '\n' + show.genre,
          href: '/' + show.slug,
          label: show.title + ' ansehen',
        })),
      }),
      anchor: 'spielplan',
    },
    section(
      'nf-buehne',
      'showcase-hero',
      'Bühne und Spielort',
      {
        heading: 'Die Schalthalle.',
        subheading: 'Leipzig  /  Plagwitz',
        text: 'Eine niedrige Bühne, ein Raum für rund 120 Gäste. Der Eingang zur Schalthalle liegt im Innenhof.',
        image: { ...liveSet },
        primaryLabel: 'Einlass und Zugang',
        primaryHref: '/spielort',
      },
      { theme: 'dark', imageSide: 'left' },
    ),
  ];
  const programmePages = concerts.map(show =>
    page(
      show.slug,
      show.title,
      show.billing +
        ' in der Schalthalle Leipzig am ' +
        show.day +
        '2027. Einlass ' +
        show.doors +
        ', Konzertbeginn ' +
        show.start +
        ' Uhr.',
      [
        section(
          'nf-detail-' + show.slug,
          'showcase-hero',
          'Konzertdetails',
          {
            heading: show.title,
            subheading: 'Sa. ' + show.day + '2027  /  ' + show.start + ' Uhr',
            text: show.text,
            ...(show === first ? { image: { ...liveSet }, caption: 'Schalthalle Leipzig   /   ' + show.genre } : {}),
            ...(show.slug === 'rauschwerk'
              ? { image: { ...loopPoster }, caption: 'Rauschwerk   /   Tape-Loops & Bass' }
              : {}),
            primaryLabel: 'Zum Ablauf',
            primaryHref: '#ablauf',
            secondaryLabel: 'Gesamtes Programm',
            secondaryHref: '/#spielplan',
          },
          { theme: show === first ? 'accent' : 'dark' },
        ),
        {
          ...section('nf-ablauf-' + show.slug, 'timeline', 'Einlass und Spielzeiten', {
            heading: 'Der Abend',
            text: 'Abendkasse 14 €  /  ermäßigt 9 €',
            items: [[show.doors, 'Einlass', 'Die Abendkasse und die Bar im Foyer öffnen.'], ...show.sets].map(
              ([meta, title, text], i) => ({ id: show.slug + '-set-' + i, meta, title, text }),
            ),
            primaryLabel: 'Zum Spielort',
            primaryHref: '/spielort',
          }),
          anchor: 'ablauf',
        },
      ],
    ),
  );
  const venue = page(
    'spielort',
    'Spielort',
    'Besuch der Schalthalle Leipzig. Informationen zu Zugang, Abendkasse und Garderobe.',
    [
      section(
        'nf-ort',
        'showcase-hero',
        'Spielort',
        {
          heading: 'Schalthalle\nLeipzig.',
          subheading: 'Der Spielort',
          text: 'Ein ehemaliger Schaltraum in Leipzig-Plagwitz. Zwischen den alten Pfeilern ist Platz für eine niedrige Bühne und rund 120 Gäste.',
          primaryLabel: 'Zum Programm',
          primaryHref: '/#spielplan',
        },
        { theme: 'dark' },
      ),
      section('nf-besuch', 'editorial-index', 'Besuchsinformationen', {
        heading: 'Dein Besuch',
        items: [
          {
            id: 'zugang',
            meta: '01',
            title: 'Zugang',
            text: 'Der stufenlose Eingang liegt im Innenhof. Saal, Bar und die rollstuhlgerechte Toilette befinden sich auf einer Ebene.',
          },
          {
            id: 'abendkasse',
            meta: '02',
            title: 'Abendkasse',
            text: 'Die Kasse öffnet mit dem Einlass. Alle Abende kosten 14 €, ermäßigt 9 €. Zahlung ist bar oder mit Karte möglich.',
          },
          {
            id: 'gehoerschutz',
            meta: '03',
            title: 'Gehörschutz',
            text: 'Kostenlose Ohrstöpsel liegen an der Bar im Foyer. Hier findest du auch Sitzplätze für eine Pause.',
          },
        ],
      }),
    ],
  );
  content.pages = [home, ...programmePages, venue, ...legal];
}
