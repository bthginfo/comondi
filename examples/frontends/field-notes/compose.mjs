const photographicPlate = (file, alt, width, height, position = '50% 50%') => ({
  src: '/media/example/' + file,
  alt,
  width,
  height,
  position,
});

const ridgeline = photographicPlate(
  'falkengrat.webp',
  'Schmaler grüner Bergrücken vor gestaffelten Kalkgipfeln.',
  1774,
  443,
);
const cover = photographicPlate(
  'falkengrat-atlas.webp',
  'Ein Wanderer im roten Anorak auf dem schmalen Grat unter dem markanten Kalkgipfel.',
  1672,
  941,
  '50% 0%',
);
// The same photograph with the walker in the frame, for the ridge stage of the stage sheet.
const ridgeWalk = { ...cover, position: '100% 50%' };
const larches = photographicPlate(
  'laerchenboden.webp',
  'Heller Kiesweg zwischen Lärchen und niedrigem Heidelbeerkraut.',
  1200,
  800,
);
const hut = photographicPlate(
  'kesselhuette.webp',
  'Eine kleine Berghütte am steinigen Weg über dem grünen Talkessel.',
  1774,
  443,
  '0% 50%',
);

const stages = [
  {
    id: 'laerchenboden',
    title: 'Lärchenboden',
    meta: 'Etappe 01  /  3,6 km  /  1 h 25',
    text: 'Am Bach ist es noch kühl. In weiten Schleifen steigt der Weg durch die lichten Lärchen, bis die letzten Bäume hinter einer Geländekante verschwinden.',
    details: ['Lärchenboden · 1.520 m', 'Bachkehre · 1.660 m', 'Waldgrenze · 1.805 m', 'Lärchensattel · 1.870 m'],
    image: larches,
  },
  {
    id: 'falkengrat',
    title: 'Falkengrat',
    meta: 'Etappe 02  /  3,1 km  /  1 h 40',
    text: 'Über dem Sattel wird der Horizont weit. Der schmale Rücken hält die Linie zwischen den Tälern. Kurz vor der höchsten Kuppe zeigen sich die hellen Kalkbänder.',
    details: ['Lärchensattel · 1.870 m', 'Kalkschulter · 2.030 m', 'Einschartung · 1.990 m', 'Falkengrat · 2.180 m'],
    image: ridgeline,
  },
  {
    id: 'kesselhuette',
    title: 'Kesselhütte',
    meta: 'Etappe 03  /  5,1 km  /  1 h 25',
    text: 'Unterhalb der Kante sammelt sich die Wärme. An der kleinen Hütte knickt der Pfad in den Kessel ab und folgt dem Wasser zurück zum Lärchenboden.',
    details: ['Falkengrat · 2.180 m', 'Kesselhütte · 1.860 m', 'Kesselbach · 1.735 m', 'Lärchenboden · 1.520 m'],
    image: hut,
  },
];

export function compose(content, brief) {
  const home = content.pages.find(page => page.slug === '');
  const makeSection = (id, anchor, type, name, fields, design = {}) => ({
    id,
    anchor,
    type,
    name,
    visible: true,
    content: fields,
    design: {
      theme: 'light',
      headingFont: 'display',
      headingTypeface: 'cormorant-garamond',
      bodyTypeface: 'dm-sans',
      fontScale: 1,
      radius: 0,
      border: 0,
      spacing: 'normal',
      width: 'wide',
      imageSide: 'left',
      columns: 3,
      animation: 'none',
      align: 'left',
      ...design,
    },
  });
  const config = content.config;
  const brand = brief.projectName;
  config.name = brand;
  config.phone = brief.phone || '';
  config.legalName = brief.legalName || brand;
  config.defaultWebsiteLanguage = 'de';
  config.tagline = 'Atlas für Bergwege';
  config.designVariant = 1;
  Object.assign(config.theme, { ...brief.colors, font: 'dm-sans', radius: 0, presentation: 'editorial' });
  config.navigation = [
    { label: 'Feldjournal', href: '/' },
    { label: 'Wegpunkte', href: '/#wegpunkte' },
    { label: 'Etappenblatt', href: '/etappenblatt' },
  ];
  config.footerText = 'Ein Feldjournal für Wege zwischen Waldgrenze und Gipfel.';
  config.footer = {
    ...config.footer,
    brandText: brand,
    ctaLabel: 'Zum Etappenblatt',
    ctaHref: '/etappenblatt',
    showAddress: false,
    showContact: false,
    showHours: false,
    navigationHeading: 'Im Journal',
    columns: [{ id: 'journal', title: 'Im Journal', links: config.navigation }],
    copyright: '© {year} ' + brand,
  };
  // The journal has no magazine. The sample posts of the profile do not belong to this tour.
  if (config.blog) Object.assign(config.blog, { enabled: false, showInNavigation: false });
  content.posts = [];
  const routeTitle = brief.hero?.heading || 'Am Falkengrat.';
  home.title = 'Feldjournal';
  home.locale = 'de';
  home.seo = {
    title: routeTitle + ' | ' + brand,
    description: brief.hero?.text ?? config.footerText,
    image: cover.src,
    noindex: false,
  };
  home.sections = [
    makeSection(
      'grat-auftakt',
      'feldjournal',
      'showcase-hero',
      'Titelbild',
      {
        heading: routeTitle,
        subheading: 'Tourstudie 01  /  Spätsommer',
        text: brief.hero?.text ?? config.footerText,
        image: cover,
        caption: 'Abb. 01   /   Im Anstieg zum Falkengrat, 2.180 m',
        primaryLabel: 'Die Route erkunden',
        primaryHref: '#wegpunkte',
      },
      { heroLayout: 'panorama', theme: 'dark' },
    ),
    makeSection('grat-daten', 'routenprofil', 'stats', 'Routenprofil', {
      heading: 'Routenprofil',
      items: [
        { id: 'strecke', title: '11,8 km', text: 'Weglänge' },
        { id: 'hoehenmeter', title: '700 m', text: 'Aufstieg' },
        { id: 'gehzeit', title: '4 h 30', text: 'Gehzeit' },
      ],
    }),
    makeSection('grat-wegpunkte', 'wegpunkte', 'project-stage', 'Wegpunkte', {
      heading: 'Das Wegbuch.',
      subheading: 'Geländenotizen  /  Drei Etappen',
      items: stages.map(stage => ({ ...stage, label: 'Im Etappenblatt lesen', href: '/etappenblatt#' + stage.id })),
    }),
  ];
  const sheet = {
    id: 'grat-etappenblatt',
    slug: 'etappenblatt',
    title: 'Etappenblatt',
    locale: 'de',
    seo: {
      title: 'Etappenblatt · Falkengrat | ' + brand,
      description: 'Die drei Etappen am Falkengrat mit Weglänge, Gehzeit und Höhenangaben.',
      image: ridgeline.src,
      noindex: false,
    },
    sections: [
      makeSection(
        'grat-blatt-titel',
        'tourblatt',
        'showcase-hero',
        'Etappenblatt',
        {
          heading: 'Etappenblatt.',
          subheading: 'Tourstudie 01  /  Falkengrat',
          text: 'Vom Lärchenboden über den Grat und durch den Kessel zurück. Die Wegpunkte der fiktiven Runde mit Höhen, Gehzeiten und Feldnotizen.',
          image: ridgeline,
          caption: 'Abb. 02   /   Der Rücken zwischen beiden Tälern',
          primaryLabel: 'Zurück zum Feldjournal',
          primaryHref: '/',
        },
        { heroLayout: 'panorama' },
      ),
      ...stages.map((stage, index) =>
        makeSection(
          'grat-blatt-' + stage.id,
          stage.id,
          'split',
          stage.title,
          {
            heading: stage.title,
            subheading: stage.meta,
            text: stage.text,
            // Every photograph appears once on the sheet: the opening shows the ridge, its stage shows the walker.
            image: stage.id === 'falkengrat' ? ridgeWalk : stage.image,
            items: stage.details.map((title, index) => ({
              id: stage.id + '-notiz-' + index,
              title,
              text: '',
              icon: 'MapPin',
            })),
          },
          { imageSide: index % 2 === 0 ? 'right' : 'left' },
        ),
      ),
    ],
  };
  content.pages = [home, sheet, ...content.pages.filter(page => ['impressum', 'datenschutz'].includes(page.slug))];
}
