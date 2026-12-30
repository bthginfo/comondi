import { personImage } from '../../src/lib/motif/images.mjs';
import { createTopicSearchContent, starterArtwork } from '../../src/lib/starter-visuals.mjs';

// Complete starting homepages for the four standard profiles. Every section comes from the
// existing library and stays editable in the CMS. Copy is written from the provider's point of
// view; people, projects and values are visibly marked as examples until real content replaces them.

const art = name => ({ ...starterArtwork[name] });
const entries = (prefix, list) => list.map((entry, index) => ({ id: `${prefix}-${index + 1}`, ...entry }));

/** @param {string} id @param {string} type @param {string} name @param {object} content @param {object} design */
const block = (id, type, name, content, design) => ({ id, type, name, visible: true, content, design });

function contactPerson(id, config, { heading, text, role, about, href, design = {} }) {
  return block(
    id,
    'team',
    'Ansprechperson',
    {
      heading,
      text,
      items: [
        {
          id: `${id}-1`,
          title: 'Vorname Nachname',
          meta: role,
          text: about,
          image: personImage(0),
          email: config.email,
          phone: config.phone,
          href,
          label: 'Kontakt',
        },
      ],
    },
    design,
  );
}

const closing = {
  services: {
    heading: 'Erzählen Sie uns von Ihrem Vorhaben.',
    text: 'Ein paar Sätze genügen: was, wo und bis wann. Wir melden uns mit einem Terminvorschlag für das Erstgespräch.',
    primaryLabel: 'Anfrage senden',
  },
  portfolio: {
    heading: 'Ein Projekt im Kopf?',
    text: 'Schreiben Sie mir, worum es geht und bis wann es fertig sein soll. Ich antworte mit ersten Fragen und einem Terminvorschlag.',
    primaryLabel: 'Projekt anfragen',
  },
  consulting: {
    heading: 'Ein Erstgespräch vereinbaren.',
    text: 'Schildern Sie kurz Ihre Ausgangslage. Wir schlagen einen Termin vor und klären vorab, welches Format passt.',
    primaryLabel: 'Termin anfragen',
  },
  editorial: {
    heading: 'Ein Thema für uns?',
    text: 'Schreiben Sie uns, worüber wir berichten sollten, oder fragen Sie nach einer Kooperation.',
    primaryLabel: 'Eine Geschichte vorschlagen',
  },
  creator: {
    heading: 'Lass uns etwas zusammen machen.',
    text: 'Schreib mir, wenn du eine Idee oder eine Anfrage für eine Kooperation hast.',
  },
};

/**
 * People of the consulting team page: four example roles with the portrait placeholder. The face row on the start page
 * shows them until real, approved portraits replace the placeholders. Personal e-mail addresses come with the real
 * people; the office address stays in the contact person card and the contact section.
 */
export function exampleTeam() {
  return entries(
    'team',
    [
      ['Beratung und Erstgespräch', 'Führt das Erstgespräch und begleitet Ihr Vorhaben bis zum Abschluss.'],
      ['Analyse und Zahlen', 'Rechnet Kosten und Varianten durch und bereitet Entscheidungen vor.'],
      ['Umsetzung und Termine', 'Plant die Etappen und hält Termine und Zuständigkeiten im Blick.'],
      ['Büro und Organisation', 'Nimmt Anfragen entgegen und vereinbart Termine.'],
    ].map(([role, text], index) => ({
      title: 'Vorname Nachname',
      meta: role + ' · Beispielprofil',
      text,
      image: personImage(index),
    })),
  );
}

/** Closing call to action per profile; each asks for a concrete next step. */
export function closingCopy(profile) {
  return closing[profile];
}

/** Services: the lit windows of a street. Every service is a window of its own, the work wipes past a standing title. */
function services({ config, cover, cta, feature, look }) {
  return [
    cover,
    block(
      'home-offer',
      'services',
      'Leistungen',
      {
        heading: 'Damit kommen Sie zu uns.',
        text: 'Beispiele für einen Handwerksbetrieb. Jede Leistung führt direkt zur passenden Anfrage.',
        items: entries('offer', [
          {
            title: 'Beraten',
            icon: 'MessagesSquare',
            image: art('planning'),
            href: '/kontakt?thema=Termin%20vor%20Ort',
            label: 'Termin vereinbaren',
            text: 'Wir kommen vorbei, messen aus und sagen Ihnen offen, was sich lohnt und was nicht.',
          },
          {
            title: 'Bauen',
            icon: 'Hammer',
            image: art('sparks'),
            href: '/kontakt?thema=Neues%20Vorhaben',
            label: 'Vorhaben schildern',
            text: 'Zuschnitt und Vormontage in der Werkstatt, Einbau bei Ihnen. So bleibt die Baustelle klein.',
          },
          {
            title: 'Reparieren',
            icon: 'Wrench',
            image: art('toolWall'),
            href: '/kontakt?thema=Reparatur',
            label: 'Schaden melden',
            text: 'Was noch gut ist, bleibt. Wir ersetzen die Teile, die wirklich verschlissen sind.',
          },
          {
            title: 'Warten',
            icon: 'CalendarCheck2',
            image: art('glassCorridor'),
            href: '/kontakt?thema=Wartung',
            label: 'Wartung anfragen',
            text: 'Prüfen, nachstellen, dokumentieren. Wie oft wir kommen, legen wir gemeinsam fest.',
          },
        ]),
      },
      look({ theme: 'light', spacing: 'normal' }),
    ),
    block(
      'home-process',
      'steps',
      'Ablauf',
      {
        heading: 'Vom Anruf bis zur Übergabe.',
        text: 'Sie haben die ganze Zeit dieselbe Ansprechperson.',
        items: entries('process', [
          {
            title: 'Anruf',
            text: 'Sie sagen, was ansteht. Wir fragen nach Maßen, Fotos und dem Wunschtermin.',
          },
          {
            title: 'Termin vor Ort',
            text: 'Wir sehen uns alles an und klären, was möglich ist und was es braucht.',
          },
          {
            title: 'Angebot',
            text: 'Sie bekommen jede Position schriftlich, dazu Beginn und Dauer.',
          },
          {
            title: 'Ausführung',
            text: 'Wir arbeiten wie besprochen und gehen das Ergebnis zum Schluss mit Ihnen durch.',
          },
        ]),
      },
      look({ theme: 'light', spacing: 'normal', columns: 4 }),
    ),
    {
      ...feature,
      content: {
        heading: 'Zuletzt fertig geworden.',
        text: 'Beispielprojekte.',
        items: entries('work', [
          {
            meta: 'Beispielprojekt, Innenausbau',
            title: 'Treppenhaus im Altbau',
            image: art('architecture'),
            text: 'Neue Stufen aus Naturstein, eine Wand aus Holzlamellen und deutlich mehr Tageslicht.',
          },
          {
            meta: 'Beispielprojekt, Umbau',
            title: 'Besprechung in der alten Halle',
            image: art('loft'),
            text: 'Glas statt Mauer: Der Raum bleibt offen, Gespräche bleiben drinnen.',
          },
          {
            meta: 'Beispielprojekt, Möbel',
            title: 'Empfang aus Holz und Glas',
            image: art('lounge'),
            text: 'Einbauten nach Maß, in der Werkstatt gefertigt und in zwei Etappen montiert.',
          },
        ]),
      },
    },
    contactPerson('home-person', config, {
      heading: 'Wer ans Telefon geht.',
      text: 'Und auch auf der Baustelle steht.',
      role: 'Projektleitung, Beispielprofil',
      about: 'Ich nehme Ihre Anfrage an, komme zum ersten Termin und bin während der Arbeiten für Sie da.',
      href: '/ueber-uns',
      design: look({ theme: 'light', spacing: 'normal' }),
    }),
    block(
      'home-faq',
      'faq',
      'Häufige Fragen',
      {
        heading: 'Vor dem ersten Termin.',
        items: entries('faq', [
          {
            title: 'Wie setzt sich der Preis zusammen?',
            text: 'Aus Umfang, Material und Aufwand vor Ort. Nach dem ersten Termin erhalten Sie ein schriftliches Angebot, in dem jede Position einzeln steht.',
          },
          {
            title: 'Wie lange dauert ein Vorhaben?',
            text: 'Das hängt vom Umfang und vom Vorlauf ab. Im Angebot stehen Beginn und voraussichtliche Dauer.',
          },
          {
            title: 'Was sollte ich bereithalten?',
            text: 'Fotos, Maße, vorhandene Pläne oder eine kurze Beschreibung genügen. Den Rest klären wir vor Ort.',
          },
          {
            title: 'Übernehmen Sie auch kleine Reparaturen?',
            text: 'Ja. Schicken Sie am besten ein Foto mit, dann können wir das passende Material gleich mitbringen.',
          },
        ]),
      },
      look({ theme: 'soft', spacing: 'normal' }),
    ),
    ...cta,
  ].map(section => ({ ...section, design: { ...look(), ...section.design } }));
}

/** Portfolio: the works are the page. One line each, the picture stands behind the line that is read. */
function portfolio({ config, cover, cta, feature, look }) {
  return [
    cover,
    feature,
    block(
      'home-fields',
      'editorial-index',
      'Leistungen',
      {
        heading: 'Wobei ich helfe.',
        text: 'Einzeln beauftragt oder zusammen.',
        items: entries('field', [
          {
            title: 'Räume',
            image: art('lounge'),
            href: '/kontakt?thema=Raumkonzept',
            label: 'Raum besprechen',
            text: 'Von der Bestandsaufnahme bis zum Entwurf für Licht, Material und Möbel.',
          },
          {
            title: 'Objekte',
            image: art('materials'),
            href: '/kontakt?thema=Objekt',
            label: 'Objekt besprechen',
            text: 'Gefäße, Leuchten und Möbel in kleiner Auflage. Erst das Muster, dann die Serie.',
          },
          {
            title: 'Bücher',
            image: art('planning'),
            href: '/kontakt?thema=Buch',
            label: 'Buch besprechen',
            text: 'Kataloge, Bildbände und Broschüren: Bildfolge, Satz, Papier und Andruck.',
          },
        ]),
      },
      look({ theme: 'light', spacing: 'normal' }),
    ),
    block(
      'home-statement',
      'statement',
      'Große Aussage',
      {
        heading: 'Zuerst sehe ich nach, was schon da ist.',
        text: 'Mich interessiert, wie Material, Licht und Form zusammenwirken und wie etwas nach zehn Jahren aussieht. Deshalb beginnt jedes Projekt mit genauem Hinsehen.',
        primaryLabel: 'Über mich',
        primaryHref: '/ueber-uns',
      },
      look({ theme: 'dark', spacing: 'airy' }),
    ),
    contactPerson('home-person', config, {
      heading: 'Mit wem Sie sprechen.',
      text: 'Von der ersten Idee bis zur Übergabe direkt mit mir.',
      role: 'Gestaltung und Fotografie, Beispielprofil',
      about: 'Ich übernehme Konzept, Gestaltung und Abstimmung selbst und hole für Bau und Druck Betriebe dazu.',
      href: '/kontakt',
      design: look({ theme: 'light', spacing: 'normal' }),
    }),
    block(
      'home-faq',
      'faq',
      'Häufige Fragen',
      {
        heading: 'Vor dem ersten Gespräch.',
        items: entries('faq', [
          {
            title: 'Was kostet ein Projekt?',
            text: 'Das hängt von Umfang, Nutzungsrechten und Zeitrahmen ab. Nach einem ersten Gespräch erhalten Sie ein Angebot zum Festpreis oder mit einem klar benannten Tagessatz.',
          },
          {
            title: 'Wie lange dauert es?',
            text: 'Den Zeitplan legen wir zu Beginn gemeinsam fest. Er hängt vor allem davon ab, wie viele Abstimmungen und Termine vor Ort nötig sind.',
          },
          {
            title: 'Was brauchen Sie von mir?',
            text: 'Ein paar Sätze zum Vorhaben, vorhandene Pläne oder Fotos und den Wunschtermin. Alles Weitere frage ich nach.',
          },
        ]),
      },
      look({ theme: 'soft', spacing: 'normal' }),
    ),
    ...cta,
  ].map(section => ({ ...section, design: { ...look(), ...section.design } }));
}

/**
 * Consulting: the start page asks first. Its opening is a sentence to complete, the topics below it are the offer.
 * In design 1 (looks "liquid-glass" and "photo-atlas") a picture opens the page and the topics follow it.
 */
function consulting({ cover, cta, feature, look }) {
  return [
    cover,
    ...(cover.type === 'topic-search'
      ? []
      : [
          block(
            'home-topics',
            'topic-search',
            'Themen-Suche',
            createTopicSearchContent(),
            look({ theme: 'soft', spacing: 'normal' }),
          ),
        ]),
    feature,
    block(
      'home-formats',
      'comparison',
      'Gegenüberstellung',
      {
        heading: 'Klar umrissen, klar abgerechnet.',
        text: 'Beispiele für die Zusammenarbeit. Der Umfang bestimmt den Preis, vor Beginn erhalten Sie ein schriftliches Angebot.',
        items: entries('format', [
          {
            title: 'Standortbestimmung',
            meta: 'Festpreis',
            href: '/kontakt?thema=Standortbestimmung',
            label: 'Anfragen',
            text: 'Ein bis zwei Termine, in denen wir die Ausgangslage aufnehmen und Ihre Möglichkeiten ordnen.',
            details: ['Schriftliche Zusammenfassung', 'Beispiel: zwei bis drei Wochen'],
          },
          {
            title: 'Begleitung',
            meta: 'Nach Aufwand',
            href: '/kontakt?thema=Begleitung',
            label: 'Anfragen',
            text: 'Wir arbeiten in vereinbarten Etappen mit und rechnen nach Tagessatz ab.',
            details: ['Schätzung des Aufwands vorab', 'Übersicht nach jeder Etappe'],
          },
          {
            title: 'Rücksprache',
            meta: 'Monatliche Pauschale',
            href: '/kontakt?thema=R%C3%BCcksprache',
            label: 'Anfragen',
            text: 'Feste Termine für Entscheidungen im laufenden Betrieb.',
            details: ['Umfang und Laufzeit nach Absprache', 'Kurze Notiz nach jedem Termin'],
          },
        ]),
      },
      look({ theme: 'light', spacing: 'normal', columns: 3 }),
    ),
    // The people come from the team page; the row only links there.
    block(
      'home-faces',
      'face-row',
      'Gesichterreihe',
      {
        heading: 'Mit wem Sie sprechen.',
        text: 'Wer das Erstgespräch führt, bleibt bis zum Schluss für Sie da.',
        primaryLabel: 'Team kennenlernen',
        primaryHref: '/team',
      },
      look({ theme: 'soft', spacing: 'normal' }),
    ),
    block(
      'home-faq',
      'faq',
      'Häufige Fragen',
      {
        heading: 'Vor dem ersten Termin.',
        items: entries('faq', [
          {
            title: 'Wie wird abgerechnet?',
            text: 'Je nach Auftrag zum Festpreis, nach Tagessatz oder als monatliche Pauschale. Vor Beginn erhalten Sie ein schriftliches Angebot.',
          },
          {
            title: 'Wie lange dauert eine Beratung?',
            text: 'Eine Standortbestimmung umfasst im Beispiel zwei bis drei Wochen. Längere Begleitungen planen wir in Etappen, die jeweils mit einem Ergebnis abschließen.',
          },
          {
            title: 'Wie läuft das Erstgespräch ab?',
            text: 'Sie schildern Ihre Ausgangslage, wir stellen Fragen und schätzen ein, was zu Ihnen passt. Danach erhalten Sie eine kurze Zusammenfassung.',
          },
          {
            title: 'Wer arbeitet an meinem Vorhaben mit?',
            text: 'Sie haben eine feste Ansprechperson. Wer zusätzlich beteiligt ist, stimmen wir vor Beginn mit Ihnen ab.',
          },
        ]),
      },
      look({ theme: 'light', spacing: 'normal' }),
    ),
    ...cta,
  ].map(section => ({ ...section, design: { ...look(), ...section.design } }));
}

/** Editorial: a pile of coloured paper. The newest post is the cover, the others follow as sheets of their own. */
function editorial(parts) {
  if (parts.modern) return magazine(parts);
  const { cover, cta, feature, look } = parts;
  return [
    cover,
    block(
      'home-magazine',
      'blog-editorial',
      'Leitbeitrag und Liste',
      {
        heading: 'Neu im Magazin',
        blogFeed: { limit: 4, archiveLink: true },
      },
      look({ theme: 'light', spacing: 'normal' }),
    ),
    feature,
    ...editorialRest(parts, 'cards'),
    ...cta,
  ].map(section => ({ ...section, design: { ...look(), ...section.design } }));
}

function magazine({ look, blogSlug, ...parts }) {
  return [
    block(
      'home-magazine',
      'blog-editorial',
      'Titelgeschichte und Beiträge',
      {
        heading: 'Ein Magazin über Arbeit, Räume und Dinge, die bleiben.',
        blogFeed: { limit: 5, archiveLink: true },
        primaryLabel: 'Alle Geschichten',
        primaryHref: '/' + blogSlug,
      },
      look({ theme: 'light', spacing: 'normal', width: 'full' }),
    ),
    block(
      'home-place',
      'split',
      'Bild und Text',
      {
        heading: 'Jede Geschichte beginnt an einem Ort.',
        text: 'Wir fahren hin, sehen zu und fragen nach. Erst danach wird geschrieben. Deshalb erscheinen hier wenige Beiträge, und jeder hat einen Anlass.',
        image: art('readingRoom'),
        primaryLabel: 'Über die Redaktion',
        primaryHref: '/ueber-uns',
      },
      look({ theme: 'light', spacing: 'normal', imageSide: 'right' }),
    ),
    ...editorialRest({ look, blogSlug, ...parts }, 'editorial-index'),
  ].map(section => ({ ...section, design: { ...look(), ...section.design } }));
}

/** Topics and questions. Each topic leads to a story that belongs to it. */
function editorialRest({ look, blogSlug }, type) {
  return [
    block(
      'home-sections',
      type,
      type === 'cards' ? 'Themenkarten' : 'Themenverzeichnis',
      {
        heading: 'Worüber wir schreiben.',
        items: entries('rubric', [
          {
            title: 'Garten',
            icon: 'Leaf',
            href: '/' + blogSlug + '/erde-ist-kein-dreck',
            label: 'Erde ist kein Dreck',
            text: 'Böden, Pflanzen und Leute, die mehr davon verstehen als wir.',
          },
          {
            title: 'Werkstatt',
            icon: 'Hammer',
            href: '/' + blogSlug + '/zwei-haende-eine-scheibe',
            label: 'Zwei Hände, eine Scheibe',
            text: 'Handgriffe, Material und Werkzeug, aus der Nähe betrachtet.',
          },
          {
            title: 'Räume',
            icon: 'Building2',
            href: '/' + blogSlug + '/drei-vasen-ein-fehler',
            label: 'Drei Vasen, ein Fehler',
            text: 'Wohnungen, Ateliers und Gegenstände und warum sie so geworden sind.',
          },
        ]),
      },
      look({ theme: 'light', spacing: 'normal', columns: 3 }),
    ),
    block(
      'home-faq',
      'faq',
      'Häufige Fragen',
      {
        heading: 'Fragen an die Redaktion.',
        items: entries('faq', [
          {
            title: 'Wie kann ich ein Thema vorschlagen?',
            text: 'Schreiben Sie uns, worum es geht und warum es andere interessieren könnte. Wir melden uns, wenn das Thema in unsere Planung passt.',
          },
          {
            title: 'Was kostet eine Kooperation?',
            text: 'Der Preis richtet sich nach Format, Umfang und Laufzeit. Sie erhalten vorab ein Angebot, und jede Kooperation ist als Anzeige gekennzeichnet.',
          },
          {
            title: 'Wie lange dauert es bis zur Veröffentlichung?',
            text: 'Das hängt von der Recherche und den Terminen vor Ort ab. Den voraussichtlichen Termin nennen wir mit der Zusage.',
          },
          {
            title: 'Wie läuft ein Besuch ab?',
            text: 'Wir vereinbaren einen Termin, sprechen mit den Beteiligten und fotografieren. Vor der Veröffentlichung prüfen Sie die Fakten im Text.',
          },
        ]),
      },
      look({ theme: 'soft', spacing: 'normal' }),
    ),
  ];
}

const compositions = { services, portfolio, consulting, editorial };

/**
 * @param {string} profile
 * @param {{config: object, cover: object, cta: object, feature: object, look: (overrides?: object) => object, blogSlug: string, modern?: boolean}} parts
 */
export function homeSections(profile, parts) {
  return compositions[profile](parts);
}

/**
 * Example posts, so that a new magazine starts as one: a report, a visit, a conversation, some advice and the portrait
 * of a thing. Every teaser says that it is an example, and so does the first section of each text.
 */
export function examplePosts(author = 'Redaktion') {
  const design = {
    theme: 'light',
    headingFont: 'display',
    fontScale: 1,
    radius: 10,
    border: 0,
    spacing: 'normal',
    width: 'normal',
    imageSide: 'right',
    columns: 3,
    animation: 'none',
    align: 'left',
  };
  const post = (slug, date, title, excerpt, image, parts) => ({
    id: 'example-' + slug,
    slug,
    title,
    excerpt: 'Beispielbeitrag: ' + excerpt,
    author,
    date,
    updatedAt: date + 'T09:00:00.000Z',
    status: 'published',
    ...(image ? { cover: art(image) } : {}),
    sections: parts.map((part, index) =>
      Array.isArray(part)
        ? {
            id: `example-${slug}-text-${index + 1}`,
            type: 'richtext',
            name: part[0] || 'Fließtext',
            visible: true,
            content: { heading: part[0], text: part.slice(1).join('\n\n') },
            design,
          }
        : {
            id: `example-${slug}-picture-${index + 1}`,
            type: 'gallery',
            name: 'Bild in voller Breite',
            visible: true,
            content: { heading: '', images: [art(part.picture)] },
            design: { ...design, width: 'full' },
          },
    ),
    seo: { title: title + ' · Beispielbeitrag', description: 'Beispielbeitrag: ' + excerpt },
  });
  return [
    post(
      'was-am-feldrand-blueht',
      '2026-11-26',
      'Was am Feldrand blüht',
      'Ein Morgen mit einem Landwirt, der einen Streifen Acker für den Mohn stehen lässt.',
      'poppyField',
      [
        [
          '',
          'Kurz nach sechs liegt noch Tau auf der Gerste. Der Landwirt stellt den Motor ab, steigt vom Trecker und geht die letzten Meter zu Fuß. Am Rand des Feldes, dort, wo der Boden steinig wird, steht der Mohn.',
          'Früher hat er diesen Streifen mitbestellt. Jahr für Jahr stand die Gerste hier dünn. Irgendwann ließ er die Sämaschine oben. Seitdem kommt der Mohn von allein.',
          'Diese Geschichte ist ein Beispiel. Sie zeigt, wie ein Bericht im Magazin aufgebaut sein kann: ein Ort, eine Person, eine Frage.',
        ],
        [
          'Zwei Schritte breit',
          'Der Streifen ist so breit wie zwei Schritte und so lang wie das Feld. Auf dem Papier fehlt er in der Ernte. In der Praxis, sagt der Landwirt, habe er dort ohnehin nie viel geerntet außer Ärger mit der Maschine.',
          'Was stattdessen wächst, hat niemand gesät: Mohn, Kornblumen, Kamille, dazwischen Gräser, deren Namen er nachschlagen muss. Im Juni summt es hier so laut, dass man es vom Weg aus hört.',
        ],
        [
          'Was man dafür tun muss',
          'Fast nichts, und das ist schwerer, als es klingt. Nicht düngen. Nicht spritzen. Einmal im Spätsommer mähen und das Schnittgut wegräumen, damit der Boden mager bleibt.',
          'Vor allem aber: aushalten, dass es unordentlich aussieht. Im ersten Jahr haben ihn die Nachbarn gefragt, ob er den Rand vergessen habe. Inzwischen fragen sie, ob sie Samen haben können.',
        ],
        [
          'Und wenn der Mohn nicht wiederkommt?',
          'Dann kommt etwas anderes. Mohn braucht offenen Boden. Wird der Streifen zu dicht, zieht er ein Stück weiter. Der Landwirt zuckt mit den Schultern. Er habe aufgehört, den Rand zu planen. Morgens anhalten und nachsehen, das reiche.',
        ],
      ],
    ),
    post(
      'zwei-haende-eine-scheibe',
      '2026-11-12',
      'Zwei Hände, eine Scheibe',
      'Zu Besuch in einer Töpferei, in der jeder Krug in einem Zug entsteht.',
      'pottery',
      [
        [
          '',
          'Der Ton kommt als Klotz auf die Scheibe und wehrt sich. Erst wenn er genau in der Mitte sitzt, gibt er nach. Zentrieren heißt das, und es ist der Moment, in dem in der Werkstatt niemand spricht.',
          'Diese Geschichte ist ein Beispiel für einen Werkstattbesuch: Handgriffe in ihrer Reihenfolge, Werkzeug, Material und die Frage, warum es genau so gemacht wird.',
        ],
        [
          'Daumen, Finger, Wasser',
          'Mit beiden Daumen öffnet die Töpferin den Klotz, dann zieht sie die Wand hoch. Außen stützen drei Finger, innen einer. Zu viel Wasser macht den Ton weich, zu wenig reißt ihn auf. Wie viel genau richtig ist, kann sie nicht sagen. Sie hört es.',
          'Ein Krug dauert wenige Minuten. Bis er benutzt werden kann, vergehen Wochen: trocknen, brennen, glasieren, noch einmal brennen.',
        ],
        { picture: 'ceramics' },
        [
          'Was schiefgeht, kommt zurück in die Wanne',
          'Unter dem Tisch steht alles, was nichts geworden ist. Einmal in der Woche wird daraus neuer Ton geknetet. Verschwendet wird hier nur Zeit, und auch die nicht gern.',
        ],
      ],
    ),
    post(
      'wann-ist-ein-entwurf-fertig',
      '2026-10-29',
      'Wann ist ein Entwurf fertig?',
      'Ein Gespräch über Skizzen, Zweifel und den Mut, aufzuhören.',
      undefined,
      [
        [
          '',
          'Auf dem Tisch liegen elf Fassungen desselben Stuhls. Die zwölfte fehlt, weil gerade jemand darauf sitzt. Wann hört man auf?',
          'Dieses Gespräch ist ein Beispiel. Fragen und Antworten lassen sich im Magazin als eigene Abschnitte anlegen.',
        ],
        [
          'Die erste Antwort: nie',
          'Jeder Entwurf lässt sich verbessern, sagt die Gestalterin. Man könne Kanten schärfen, Winkel ändern, Schrauben verstecken. Genau das sei das Problem. Irgendwann verbessert man nur noch, was vorher niemanden gestört hat.',
        ],
        [
          'Die zweite Antwort: wenn ihn jemand benutzt',
          'Sie stellt das Muster in die Küche und wartet. Nach einer Woche weiß sie mehr als nach einem Monat am Zeichentisch: Die Lehne ist zu niedrig, und der Hund mag die Querstrebe.',
        ],
      ],
    ),
    post(
      'erde-ist-kein-dreck',
      '2026-10-15',
      'Erde ist kein Dreck',
      'Was eine Schaufel Gartenboden verrät und was er im Herbst braucht.',
      'scoop',
      [
        [
          '',
          'Eine Handvoll genügt. Krümelig soll sie sein, dunkel, ein wenig feucht, und sie darf nach Wald riechen. Riecht sie nach nichts, fehlt etwas.',
          'Dieser Beitrag ist ein Beispiel für einen Ratgeber: eine Frage aus dem Alltag, eine klare Antwort und ein paar Dinge zum Ausprobieren.',
        ],
        [
          'Erst fühlen, dann düngen',
          'Sandiger Boden rieselt durch die Finger, lehmiger lässt sich zu einer Wurst rollen. Der eine braucht Kompost, der andere Luft. Wer das weiß, kauft weniger Säcke.',
        ],
        [
          'Eine Schaufel im Herbst',
          'Reifer Kompost kommt obenauf, nicht hinein. Den Rest erledigen die, die ohnehin dort wohnen. Wer im Frühjahr nachsieht, findet von der Schicht oft nur noch einen dünnen Rest.',
        ],
      ],
    ),
    post(
      'drei-vasen-ein-fehler',
      '2026-10-01',
      'Drei Vasen, ein Fehler',
      'Eine kleine Serie aus dem Brennofen, bei der die schiefste stehen bleiben durfte.',
      'vases',
      [
        [
          '',
          'Die kleinste steht schief. Beim Brennen ist sie ein Stück eingesackt, nicht viel, aber genug, dass man es sieht, wenn man es weiß.',
          'Dieser Beitrag ist ein Beispiel für das Porträt eines Gegenstands: ein Ding, seine Herkunft und der Grund, warum es geblieben ist.',
        ],
        [
          'Aussortiert und wieder hingestellt',
          'Zweimal kam sie in die Kiste mit der zweiten Wahl, zweimal stand sie am nächsten Morgen wieder im Regal. Ohne sie, sagt die Keramikerin, sehen die beiden anderen aus wie Ware.',
        ],
        [
          'Kapseln statt Blüten',
          'In der großen stecken Mohnkapseln vom letzten Sommer. Sie brauchen kein Wasser, werfen lange Schatten und rascheln, wenn jemand die Tür öffnet.',
        ],
      ],
    ),
  ];
}
