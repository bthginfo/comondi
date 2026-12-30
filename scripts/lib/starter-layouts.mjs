import { motifImage } from '../../src/lib/motif/images.mjs';
import {
  createStarterVisualContent,
  createTopicSearchContent,
  starterArtwork,
} from '../../src/lib/starter-visuals.mjs';
import { closingCopy, examplePosts, homeSections } from './starter-home.mjs';
import { creatorPages, starterPages, workEntries } from './starter-pages.mjs';

/** The public designs in the order of `designVariant`; the names are those of `variantNames` in src/lib/theme.ts. */
export const startDesigns = [
  'Panorama',
  'Magazin',
  'Fotobühne',
  'Noir',
  'Navy',
  'Schaufenster',
  'Verzeichnis',
  'Ausgabe',
];

/**
 * Number of a start design that is named in the briefing or on the command line: 3, "3", "Fotobühne" or "fotobuehne".
 * @param {unknown} wish
 * @returns {number}
 */
export function startDesign(wish) {
  const name = String(wish).trim().toLowerCase().replace('ue', 'ü');
  const found = startDesigns.findIndex((design, index) => name === design.toLowerCase() || name === `${index + 1}`);
  if (found < 0) throw new Error(`design unterstützt 1 bis 8 oder ${startDesigns.join(', ')}.`);
  return found + 1;
}

/**
 * Start design of each profile. `variant` is the public design (src/lib/theme.ts): services 6 "Schaufenster",
 * portfolio and consulting 7 "Verzeichnis", editorial 8 "Ausgabe". The looks "liquid-glass" and "photo-atlas" belong to
 * design 1 and keep it, with `headingTypeface`.
 */
const profileDesigns = {
  services: {
    variant: 6,
    theme: { primary: '#17265c', accent: '#ffc43d', background: '#f2f4fa', radius: 6 },
    headingTypeface: 'archivo',
    image: 'house',
    layout: 'split',
    heroDesign: { theme: 'dark' },
    intro: 'Für Häuser, Läden und Werkstätten. Rufen Sie an oder schreiben Sie uns, was ansteht.',
    tagline: 'Planen, bauen, reparieren.',
    farewell: 'Für Häuser, Läden und Werkstätten in der Umgebung.',
    feature: 'project-stage',
    featureDesign: { theme: 'dark', imageSide: 'right' },
    liveStatus: true,
  },
  portfolio: {
    variant: 7,
    theme: { primary: '#0b0b0c', accent: '#3a3dff', background: '#ffffff', radius: 0 },
    headingTypeface: 'space-grotesk',
    image: 'architecture',
    layout: 'panorama',
    heroDesign: { theme: 'light' },
    intro: 'Ausgewählte Arbeiten und die Entscheidungen hinter Material, Form und Bild.',
    tagline: 'Raum, Objekt und Buch.',
    farewell: 'Räume, Objekte und Bücher, einzeln beauftragt oder zusammen.',
    // One person speaks here, so the footer does not say "we".
    footer: { addressHeading: 'Adresse', contactHeading: 'Erreichbarkeit' },
    feature: 'project-stage',
    featureDesign: { theme: 'light', imageSide: 'left', width: 'full' },
  },
  consulting: {
    variant: 7,
    theme: { primary: '#0a2e23', accent: '#00794f', background: '#ffffff', radius: 0 },
    headingTypeface: 'fraunces',
    image: 'planning',
    layout: 'split',
    heroDesign: { theme: 'light', imageSide: 'left' },
    intro: 'Wir ordnen mit Ihnen die Ausgangslage, rechnen Varianten durch und halten fest, womit Sie beginnen können.',
    tagline: 'Beratung für Betriebe.',
    farewell: 'Vor Beginn erhalten Sie ein schriftliches Angebot.',
    feature: 'scene-sequence',
    featureDesign: { theme: 'dark', width: 'full' },
  },
  editorial: {
    variant: 8,
    theme: { primary: '#191414', accent: '#ff5a36', background: '#ffc7d6', radius: 0 },
    headingTypeface: 'cormorant-garamond',
    image: 'editorial',
    layout: 'portrait',
    intro: 'Wir schreiben über Räume, Material und die Menschen, die daraus etwas machen.',
    tagline: 'Arbeit, Räume und Dinge.',
    farewell: 'Wenige Beiträge, und jeder hat einen Anlass.',
    feature: 'project-stage',
    featureDesign: { theme: 'dark', imageSide: 'right' },
  },
  creator: {
    image: 'creator',
    intro: 'Hier findest du meine neuesten Inhalte und siehst, wie du mit mir zusammenarbeiten kannst.',
    tagline: 'Neue Inhalte und Projekte.',
    farewell: 'Du hast eine Idee? Schreib mir.',
  },
};

// Each inner page opens with its own picture, and every profile with its own set, so that the four start designs do
// not look alike. A detail never opens a page whose sections show the motif it was cut from.
// The profiles open with different photographs; the original motifs and their details are shared.
const innerPageMotifs = {
  services: { leistungen: 'materials', 'ueber-uns': 'toolWall', projekte: 'house' },
  consulting: { leistungen: 'glassCorridor', 'ueber-uns': 'loft', projekte: 'teamWorkshop' },
  portfolio: { leistungen: 'sketch', 'ueber-uns': 'materials', projekte: 'facade' },
};

const innerPageIntros = {
  leistungen: [
    'Was wir für Sie übernehmen.',
    'Vom ersten Gespräch bis zur Übergabe stimmen wir mit Ihnen ab, welche Leistungen zu Ihrem Vorhaben passen.',
  ],
  'ueber-uns': [
    'So arbeiten wir.',
    'Uns interessiert, wie sich eine Idee im Alltag bewährt. Deshalb sprechen wir früh über die Details, die später den Unterschied machen.',
  ],
  team: [
    'Wer an Ihrem Vorhaben arbeitet.',
    'Wir klären zu Beginn, wer Ihr Ansprechpartner ist und wer welche Aufgabe übernimmt.',
  ],
  projekte: [
    'Arbeiten im Detail.',
    'Schauen Sie sich an, wie aus einer Ausgangslage ein Entwurf und daraus eine konkrete Lösung wird.',
  ],
  ablauf: [
    'Vom Gespräch zur Übergabe.',
    'Sie wissen bei jedem Schritt, was entschieden ist und welche Fragen wir als Nächstes gemeinsam klären.',
  ],
  kontakt: [
    'Erzählen Sie uns, was Sie vorhaben.',
    'Schreiben Sie uns, worum es geht und wann Sie starten möchten. Wir besprechen mit Ihnen, was als Erstes sinnvoll ist.',
  ],
};

function visualSection(id, type, name, design) {
  return { id, type, name, visible: true, design, content: createStarterVisualContent(type) };
}

/** Name and search texts of a page follow its opening: the heading, if it is a sentence, and the text below it. */
function describePage(page, { heading, text }, title = page.title) {
  const sentence = /[.?!]$/.test(heading) ? heading.replaceAll('\n', ' ') : '';
  page.seo = {
    ...page.seo,
    title: page.seo.title.replace(page.title, title),
    description: [sentence, text].filter(Boolean).join(' '),
  };
  page.title = title;
}

/**
 * @param {object} content
 * @param {string} profile
 * @param {string} [aesthetic]
 * @param {number} [wished] start design of the briefing instead of the one of the profile
 */
export function applyStarterLayout(content, profile, aesthetic = 'standard', wished) {
  const selected = profileDesigns[profile];
  const variant = aesthetic === 'standard' ? (wished ?? selected.variant ?? 1) : 1;
  // Designs 6–8 close with their footer instead of a call to action.
  const modern = variant >= 6;
  const home = content.pages.find(page => page.slug === '');
  const hero = home.sections.find(section => section.id === 'home-hero');
  const contact = home.sections.find(section => section.id === 'home-cta');

  Object.assign(content.config.theme, selected.theme);
  // Both lines stand on every page. In the seed they address the owner, on a website they address its visitors.
  Object.assign(content.config, { tagline: selected.tagline, footerText: selected.farewell });
  Object.assign(content.config.footer, selected.footer);
  if (profile !== 'creator') {
    content.config.theme.presentation = profile;
    content.config.theme.font = 'manrope';
    content.config.designVariant = variant;
  }
  const photoAtlas = aesthetic === 'photo-atlas';
  if (photoAtlas) {
    Object.assign(content.config.theme, {
      aesthetic,
      primary: '#242925',
      accent: '#d3dfbe',
      background: '#f8f7f2',
      radius: 4,
      font: 'dm-sans',
    });
  }
  const headingTypeface = photoAtlas ? 'dm-sans' : selected.headingTypeface;
  const type = headingTypeface && aesthetic !== 'liquid-glass' && variant === 1 ? { headingTypeface } : {};
  const design = {
    ...hero.design,
    ...type,
    radius: content.config.theme.radius,
    spacing: 'compact',
    animation: 'reveal',
  };
  const look = (overrides = {}) => ({ ...design, ...overrides });
  const cta = {
    ...contact,
    design: { ...design, theme: 'accent' },
    content: { ...contact.content, ...closingCopy(profile), primaryHref: '/kontakt' },
  };
  const cover = {
    ...hero,
    type: profile === 'creator' ? 'creator-hero' : 'showcase-hero',
    name: profile === 'creator' ? 'Creator · Auftakt' : 'Bildbühne',
    design: {
      ...design,
      heroLayout: selected.layout,
      ...selected.heroDesign,
      ...(photoAtlas ? { heroLayout: 'split', imageSide: 'left', theme: 'light' } : {}),
      ...(profile === 'portfolio' && aesthetic === 'standard' ? { radius: 0 } : {}),
    },
    content: {
      ...hero.content,
      text: selected.intro,
      image: { ...starterArtwork[selected.image] },
      ...(photoAtlas ? {} : { caption: 'Beispielmotiv' }),
      // Short proof points below the main action and, where availability matters, the opening status on the picture.
      ...(selected.proof
        ? {
            items: selected.proof.map(([icon, title], index) => ({
              id: `hero-proof-${index + 1}`,
              icon,
              title,
              text: '',
            })),
          }
        : {}),
      ...(selected.liveStatus ? { liveStatus: true } : {}),
    },
  };

  if (profile === 'creator') {
    Object.assign(cover.content, {
      primaryLabel: 'Inhalte entdecken',
      primaryHref: '#inhalte',
      secondaryLabel: 'Media Kit',
      secondaryHref: '/media-kit',
    });
    home.sections = [cover, cta];
    content.pages = content.pages.filter(page => creatorPages[page.slug] !== null);
    for (const page of content.pages) {
      const plan = creatorPages[page.slug];
      if (!plan) continue;
      for (const section of page.sections) Object.assign(section.content, plan.words[section.id]);
      describePage(page, page.sections[0].content, plan.title);
    }
    return;
  }

  const story = selected.feature !== 'project-stage';
  const featureName =
    selected.feature === 'scene-sequence' ? 'Szenenwechsel beim Scrollen' : story ? 'Fotogeschichte' : 'Projektgalerie';
  const feature = visualSection(story ? 'home-story' : 'home-project-stage', selected.feature, featureName, {
    ...design,
    spacing: 'normal',
    ...selected.featureDesign,
  });
  if (profile === 'services') {
    Object.assign(cover.content, {
      primaryLabel: 'Anfrage senden',
      primaryHref: '/kontakt',
      secondaryLabel: 'Leistungen',
      secondaryHref: '#home-offer',
    });
  }
  if (profile === 'portfolio') {
    Object.assign(cover.content, {
      primaryLabel: 'Arbeiten ansehen',
      primaryHref: '#home-project-stage',
      secondaryLabel: 'Projekt anfragen',
      secondaryHref: '/kontakt',
    });
    // The opening shows the staircase of the reading room; the works bring their own pictures and lead to their pages.
    feature.content = {
      heading: 'Ausgewählte Arbeiten.',
      text: 'Beispielprojekte aus Raum, Objekt und Buch.',
      items: workEntries(),
    };
  }
  if (profile === 'consulting') {
    Object.assign(cover.content, { primaryLabel: 'Ablauf kennenlernen', primaryHref: '#home-story' });
    if (modern) {
      const topics = createTopicSearchContent();
      Object.assign(cover, {
        type: 'topic-search',
        name: 'Themen-Suche',
        content: {
          ...topics,
          subheading: '',
          heading: 'Wir beraten Betriebe, die',
          text: 'Schreiben Sie Ihr Thema in die Zeile oder wählen Sie eines aus der Liste.',
          search: {
            label: 'Worum geht es bei Ihnen?',
            placeholder: 'Nachfolge regeln',
            emptyHeading: 'Das klären wir am besten im Gespräch.',
            emptyText: 'Ihr Thema steht dann schon im Formular.',
          },
          image: motifImage('stage'),
          primaryLabel: 'Termin anfragen',
          primaryHref: '/kontakt',
          secondaryLabel: 'So gehen wir vor',
          secondaryHref: '#home-story',
        },
      });
    }
    const scenes = [
      ['conversation', 'Zuhören', 'Wir fragen nach, bis klar ist, worum es wirklich geht und wer am Ende entscheidet.'],
      [
        'sketch',
        'Durchrechnen',
        'Jede Variante bekommt dieselben Spalten: Aufwand, Folgekosten, Risiko. So lassen sie sich vergleichen.',
      ],
      ['loft', 'Entscheiden', 'Sie wählen. Wir schreiben auf, wer als Nächstes was tut und bis wann.'],
    ];
    feature.content = {
      heading: 'So gehen wir vor.',
      items: scenes.map(([picture, title, text], index) => ({
        id: `scene-${index + 1}`,
        title,
        text,
        image: { ...starterArtwork[picture] },
      })),
      primaryLabel: 'Alle Stationen ansehen',
      primaryHref: '/ablauf',
    };
  }
  if (profile === 'editorial') {
    Object.assign(cover.content, { primaryLabel: 'Zum Magazin', primaryHref: '/' + content.config.blog.slug });
    feature.content.heading = 'Themen für den Anfang.';
    feature.content.text = 'Beispielbilder für Geschichten über Handwerk, Garten und Räume.';
    // The posts bring their own subjects; the topics below them show others.
    feature.content.items = [
      {
        id: 'handwerk',
        meta: 'Thema · Handwerk',
        title: 'An der Werkbank',
        image: { ...starterArtwork.workshop },
        text: 'Holz, Papier und erste Muster: wie aus einer Idee ein Gegenstand wird.',
      },
      {
        id: 'draussen',
        meta: 'Thema · Draußen',
        title: 'Ein Weg durch den Wald',
        image: { ...starterArtwork.forestPath },
        text: 'Was man sieht, wenn man früh genug losgeht.',
      },
      {
        id: 'arbeitsraum',
        meta: 'Thema · Räume',
        title: 'Ein Platz am Fenster',
        image: { ...starterArtwork.windowDesk },
        text: 'Wie Licht, Pflanzen und wenige Möbel einen Arbeitsplatz ruhig machen.',
      },
    ];
    Object.assign(content.config.blog, {
      title: 'Alle Geschichten.',
      description: 'Berichte, Gespräche und Porträts, die neueste zuerst.',
      navLabel: 'Magazin',
    });
    Object.assign(content.config.footer, {
      ctaLabel: 'Eine Geschichte vorschlagen',
      ctaHref: '/kontakt?thema=Themenvorschlag',
    });
    content.posts = [...(content.posts ?? []), ...examplePosts()];
  }

  home.sections = homeSections(profile, {
    config: content.config,
    cover,
    cta: modern ? [] : [cta],
    feature,
    look,
    blogSlug: content.config.blog.slug,
    modern,
  });

  const pages = starterPages(profile) ?? {};
  content.pages = content.pages.filter(page => pages[page.slug] !== null);
  for (const [slug, plan] of Object.entries(pages))
    if (plan && !content.pages.some(page => page.slug === slug))
      content.pages.push({
        id: slug.replaceAll('/', '-'),
        slug,
        title: plan.title,
        locale: 'de-DE',
        seo: { title: `${plan.title} | ${content.config.name}`, description: plan.opening.text },
        sections: [
          {
            id: slug.replaceAll('/', '-') + '-hero',
            type: 'hero',
            name: plan.title,
            visible: true,
            content: {},
            design: {},
          },
        ],
      });
  for (const page of content.pages) {
    if (page === home) continue;
    const lead = page.sections[0];
    if (lead?.type !== 'hero') continue;
    const plan = pages[page.slug];
    if (plan) {
      const { title, opening, sections } = plan;
      describePage(page, opening, title);
      Object.assign(lead, { type: 'showcase-hero', name: 'Bildbühne' });
      lead.design = {
        ...look({ theme: opening.theme ?? selected.heroDesign?.theme ?? 'light' }),
        heroLayout: opening.layout ?? 'split',
        imageSide: opening.side ?? 'right',
      };
      lead.content = {
        heading: opening.heading,
        text: opening.text,
        ...(opening.image ? { image: { ...starterArtwork[opening.image] }, caption: 'Beispielmotiv' } : {}),
        ...(opening.facts
          ? { items: opening.facts.map((fact, index) => ({ id: `fact-${index + 1}`, title: fact, text: '' })) }
          : {}),
      };
      const existing = new Map(page.sections.map(section => [section.id, section]));
      page.sections = [
        lead,
        ...sections.map(({ design: own, content: words, ...section }) => {
          const before = existing.get(section.id);
          return {
            ...before,
            ...section,
            visible: true,
            content: { ...(before?.type === section.type ? before.content : {}), ...words },
            design: look({ spacing: 'normal', ...own }),
          };
        }),
      ];
      continue;
    }
    const motif = innerPageMotifs[profile]?.[page.slug];
    lead.type = 'showcase-hero';
    lead.design = {
      ...lead.design,
      ...type,
      radius: design.radius,
      animation: 'reveal',
      spacing: 'compact',
      heroLayout: page.slug === 'projekte' ? 'panorama' : 'split',
      imageSide: page.slug === 'ueber-uns' ? 'left' : 'right',
    };
    lead.content.image = motif ? { ...starterArtwork[motif] } : undefined;
    lead.content.caption = motif ? 'Beispielmotiv' : undefined;
    if (Object.hasOwn(innerPageIntros, page.slug)) {
      const [heading, text] = innerPageIntros[page.slug];
      Object.assign(lead.content, { heading, text });
    }

    if (page.slug === 'projekte') {
      const gallery = visualSection(
        'projects-gallery',
        profile === 'portfolio' ? 'project-index' : 'project-stage',
        profile === 'portfolio' ? 'Filterbare Projektübersicht' : 'Projektgalerie',
        { ...design, spacing: 'normal', theme: 'dark', imageSide: 'left', columns: 2 },
      );
      page.sections.splice(1, 1, gallery);
    }
    if (page.slug === 'leistungen' && (profile === 'services' || profile === 'consulting')) {
      const directory = visualSection('services-cards', 'editorial-index', 'Themenverzeichnis', {
        ...design,
        spacing: 'normal',
        theme: 'soft',
      });
      if (profile === 'services') {
        directory.type = 'services';
        directory.name = 'Leistungen';
        const icons = ['MessagesSquare', 'Layers', 'Compass'];
        directory.content.items = directory.content.items.map((item, index) => ({ ...item, icon: icons[index] }));
      }
      page.sections.splice(1, 1, directory);
    }
    if (page.slug === 'ablauf') {
      const workflow = profile === 'consulting';
      const timeline = visualSection(
        'process-steps',
        workflow ? 'workflow-demo' : 'scroll-story',
        workflow ? 'Animierter Ablauf' : 'Fotogeschichte',
        { ...design, spacing: 'normal', theme: workflow ? 'soft' : 'dark', imageSide: 'left' },
      );
      // The consulting start page opens with the planning table, so the process page starts in the workshop.
      if (workflow) {
        const [first, second] = timeline.content.items;
        [first.image, second.image] = [second.image, first.image];
      }
      page.sections.splice(1, 1, timeline);
    }
  }

  // Headings share the profile's typeface on every page, also in the sections a profile leaves as they were.
  if (type.headingTypeface)
    for (const page of content.pages)
      for (const section of page.sections)
        if (section.design && !section.design.headingTypeface) section.design = { ...section.design, ...type };
}
