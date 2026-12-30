const mediaRoot = '/media/example/';
const seriesPath = '/eisenrand';

function photograph(file, alt, caption) {
  return { src: mediaRoot + file, alt, position: '50% 50%', ...(caption ? { caption } : {}) };
}

export function compose(content, brief) {
  const site = content.config;
  const home = content.pages.find(page => page.slug === '');
  const baseDesign = {
    ...home.sections[0].design,
    headingFont: 'display',
    headingTypeface: 'cormorant-garamond',
    radius: 0,
    spacing: 'normal',
    theme: 'light',
    width: 'wide',
    imageSide: 'right',
    animation: 'reveal',
  };
  function section(id, type, name, copy, design = {}) {
    return { id, type, name, visible: true, content: copy, design: { ...baseDesign, ...design } };
  }
  const jar = () =>
    photograph(
      'eisenrand.webp',
      'Bauchiges Steinzeuggefäß mit eisenroter Glasur über hellem, unglasiertem Ton.',
      'Eisenrand I · gebranntes Steinzeug',
    );
  const specimen = () => photograph('eisenrand-freigestellt.webp', jar().alt);
  const glaze = () =>
    photograph(
      'glasurkante.webp',
      'Nahansicht der unregelmäßigen Kante, an der die eisenrote Glasur auf den hellen Scherben trifft.',
      'Glasurkante',
    );
  const foot = () =>
    photograph('standring.webp', 'Feine waagerechte Drehspuren am hellen, unglasierten Fuß des Gefäßes.', 'Fußring');
  const wheel = () =>
    photograph(
      'drehscheibe.webp',
      'Zwei Hände ziehen den feuchten Ton auf der laufenden Töpferscheibe nach oben.',
      'Zentrieren und Aufziehen auf der Drehscheibe',
    );
  const navigation = [
    { label: 'Werkansichten', href: '/#werkansichten' },
    { label: 'Serie Eisenrand', href: seriesPath },
    { label: 'Atelier', href: '/#atelier' },
  ];
  const brand = brief.projectName;
  Object.assign(site, {
    name: brand,
    legalName: brief.legalName || brand,
    tagline: 'Atelier für Keramik',
    phone: brief.phone || '',
    navigation,
    footerText: 'Handgedrehte Gefäße aus Steinzeug. Einzelstücke und kleine Serien.',
  });
  Object.assign(site.theme, { ...brief.colors, presentation: 'portfolio', radius: 0, font: 'dm-sans' });
  site.designVariant = 1;
  Object.assign(site.footer, {
    brandText: brand,
    ctaLabel: '',
    showAddress: false,
    showContact: false,
    showHours: false,
    navigationHeading: 'Im Atelier',
    columns: [{ id: 'atelierwege', title: 'Im Atelier', links: structuredClone(navigation) }],
  });
  home.title = 'Werkverzeichnis';
  home.seo = {
    title: 'Steinzeug aus dem Atelier | ' + brand,
    description:
      'Handgedrehte Gefäße aus hellem Steinzeug. Entdecken Sie die Werkserie Eisenrand, ihre Glasur und die Spuren der Drehscheibe.',
    image: jar().src,
  };
  home.sections = [
    section(
      'tonwerk-auftakt',
      'showcase-hero',
      'Atelier und Leitwerk',
      {
        heading: brief.hero.heading,
        text: brief.hero.text,
        subheading: 'Werkstudie 01  /  Keramikatelier',
        image: specimen(),
        caption: 'Abb. 01  /  Eisenrand I. Steinzeug, auf der Scheibe gedreht.',
        primaryLabel: 'Zum Werkblatt',
        primaryHref: seriesPath,
      },
      {
        heroLayout: 'split',
        spacing: 'compact',
        animation: 'none',
        theme: 'dark',
        background: '#78382f',
        textColor: '#f8f0df',
        accentColor: '#efc5a1',
      },
    ),
    section(
      'werkansichten',
      'project-stage',
      'Werkansichten wechseln',
      {
        heading: 'Am Scherben.',
        subheading: 'Materialprotokoll  /  Eisenrand I',
        text: 'Vom Fuß bis zur Schulter ändert sich die Oberfläche. Drei Ansichten zeigen, wo die Hand aufhört und der Brand beginnt.',
        items: [
          {
            id: 'eisenrand-glasur',
            title: 'Glasurkante',
            meta: 'Eisenrand I  /  Oberfläche',
            text: 'Beim Tauchen bleibt eine leicht unregelmäßige Linie. Hier liegt die eisenrote Glasur wie eine zweite Haut auf dem hellen Scherben.',
            image: glaze(),
            label: 'Zum Werkblatt',
            href: seriesPath,
          },
          {
            id: 'eisenrand-form',
            title: 'Silhouette',
            meta: 'Eisenrand I  /  Ansicht',
            text: 'Die Schulter wölbt sich weit nach außen. Darüber zieht sich der Hals zu einer kleinen Öffnung zusammen.',
            image: jar(),
            label: 'Zum Werkblatt',
            href: seriesPath,
          },
          {
            id: 'eisenrand-fuss',
            title: 'Fußring',
            meta: 'Eisenrand I  /  Untere Wandung',
            text: 'Der schmale Fuß lässt den Bauch über der Standfläche schweben. Am unglasierten Ton bleiben die Linien der Drehscheibe lesbar.',
            image: foot(),
            label: 'Zum Werkblatt',
            href: seriesPath,
          },
        ],
      },
      { imageSide: 'right', theme: 'light' },
    ),
    section(
      'atelier',
      'showcase-hero',
      'An der Drehscheibe',
      {
        heading: 'Von Hand\naufgezogen.',
        subheading: 'Aus dem Atelier',
        text: 'Eine Hand hält den Ton von innen, die andere gibt von außen nach. Wie weit der Bauch wird, entscheidet sich in wenigen Umdrehungen. Den Fuß drehen wir erst ab, wenn die Wandung lederhart ist.',
        image: wheel(),
        caption: 'Arbeitsgang 01  /  Die Wandung aufziehen',
        primaryLabel: 'Serie Eisenrand ansehen',
        primaryHref: seriesPath,
      },
      { heroLayout: 'split', imageSide: 'left', theme: 'dark' },
    ),
  ];
  const detail = {
    id: 'tonwerk-serie-eisenrand',
    slug: seriesPath.slice(1),
    title: 'Serie Eisenrand',
    locale: home.locale,
    seo: {
      title: 'Eisenrand I – Werkblatt und Detailansichten | ' + brand,
      description:
        'Ein bauchiges Einzelstück aus hellem Steinzeug mit matter Eisenoxidglasur. Werkdaten und vergrößerbare Aufnahmen von Bauch und Fuß.',
      image: jar().src,
    },
    sections: [
      section(
        'eisenrand-werkblatt',
        'showcase-hero',
        'Werkblatt Eisenrand I',
        {
          heading: 'Eisenrand I.',
          subheading: 'Objektblatt  /  Steinzeug',
          text: 'Ein bauchiges Gefäß mit knapp gefasster Mündung. Das Eisenrot endet unterhalb der breitesten Stelle. Im Streiflicht setzt sich der matte Überzug vom hellen Ton ab.',
          image: jar(),
          caption: 'Abb. 01  /  Frontalansicht des glasierten Gefäßes',
          primaryLabel: 'Werkdetails ansehen',
          primaryHref: '#werkdetails',
          secondaryLabel: 'Zum Werkverzeichnis',
          secondaryHref: '/#werkansichten',
        },
        { heroLayout: 'split', imageSide: 'left', spacing: 'compact', animation: 'none' },
      ),
      section(
        'eisenrand-werkdaten',
        'stats',
        'Maße und Brenntemperatur',
        {
          heading: 'Werkdaten',
          items: [
            { id: 'hoehe', title: '24 cm', text: 'Höhe' },
            { id: 'weite', title: '27 cm', text: 'Durchmesser' },
            { id: 'brand', title: '1.240 °C', text: 'Glattbrand' },
          ],
        },
        { spacing: 'compact' },
      ),
      section(
        'werkdetails',
        'gallery',
        'Vergrößerbare Werkdetails',
        {
          heading: 'Oberfläche und Fuß.',
          text: 'Heller Steinzeugton, auf der Scheibe gedreht. Die Glasur enthält Eisenoxid. Der Fuß bleibt unglasiert. Öffnen Sie ein Bild für die Detailansicht.',
          images: [glaze(), foot()],
          primaryLabel: 'Zurück zu den Werkansichten',
          primaryHref: '/#werkansichten',
        },
        { columns: 2 },
      ),
    ],
  };
  const starterPages = new Set(['leistungen', 'ueber-uns', 'team', 'projekte', 'ablauf', 'kontakt']);
  content.pages = [
    home,
    detail,
    ...content.pages.filter(
      page => ![home.slug, detail.slug].includes(page.slug) && !starterPages.has(page.slug.split('/')[0]),
    ),
  ];
}
