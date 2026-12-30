import { personImage } from '../../src/lib/motif/images.mjs';
import { starterArtwork } from '../../src/lib/starter-visuals.mjs';
import { exampleTeam } from './starter-home.mjs';

// Inner pages of the standard profiles. Every page has its own opening and its own order of sections, so that a new
// website is more than one layout repeated. All sections come from the library and stay editable in the CMS; people,
// projects and values are marked as examples until real content replaces them.

const art = name => ({ ...starterArtwork[name] });
const entries = (prefix, list) => list.map((entry, index) => ({ id: `${prefix}-${index + 1}`, ...entry }));

/**
 * A page as an opening and the sections below it. `opening` changes the first section of the base content, `sections`
 * lists what follows; a section that names the id of an existing one keeps its content unless it brings its own.
 * `title` renames a page of the base content or names a new one, `null` leaves a page out.
 * @typedef {{ heading: string, text?: string, image?: string, layout?: string, side?: 'left' | 'right', theme?: string, facts?: string[] }} Opening
 * @typedef {{ id: string, type: string, name: string, content?: object, design?: object }} Part
 * @typedef {Record<string, { title?: string, opening: Opening, sections: Part[] } | null>} Pages
 */

/** The people of the example workshop, on "Über uns" and on the page of the team. */
const workshopTeam = () =>
  entries('person', [
    {
      title: 'Vorname Nachname',
      meta: 'Projektleitung, Beispielprofil',
      text: 'Kommt zum ersten Termin und schreibt das Angebot.',
      image: personImage(0),
    },
    {
      title: 'Vorname Nachname',
      meta: 'Werkstatt, Beispielprofil',
      text: 'Zeichnet, fertigt und bereitet den Einbau vor.',
      image: personImage(1),
    },
    {
      title: 'Vorname Nachname',
      meta: 'Büro, Beispielprofil',
      text: 'Nimmt Anrufe an und plant die Termine.',
      image: personImage(2),
    },
  ]);

/** @returns {Pages} */
function services() {
  return {
    leistungen: {
      opening: {
        heading: 'Was wir übernehmen.',
        text: 'Alles aus einer Werkstatt. Überall gilt: erst ansehen, dann rechnen, dann anfangen.',
        image: 'workshop',
        layout: 'portrait',
      },
      sections: [
        {
          id: 'services-cards',
          type: 'editorial-index',
          name: 'Leistungen im Einzelnen',
          design: { theme: 'light' },
          content: {
            heading: 'Was dazugehört.',
            items: entries('scope', [
              {
                title: 'Beraten',
                text: 'Aufmaß, Zustand und Möglichkeiten. Sie erhalten eine ehrliche Einschätzung, auch wenn sich ein Vorhaben nicht lohnt.',
                details: ['Termin vor Ort oder per Video', 'Skizze mit Maßen', 'Einschätzung zu Aufwand und Dauer'],
                href: '/kontakt?thema=Termin%20vor%20Ort',
                label: 'Termin vereinbaren',
              },
              {
                title: 'Bauen',
                text: 'Einbauten, Treppen, Türen und Trennwände aus Holz, Stahl und Glas, vorbereitet in der Werkstatt.',
                details: ['Zeichnung zur Freigabe', 'Materialmuster', 'Einbau und Reinigung'],
                href: '/kontakt?thema=Neues%20Vorhaben',
                label: 'Vorhaben schildern',
              },
              {
                title: 'Reparieren',
                text: 'Klemmende Türen, gebrochene Beschläge, beschädigte Oberflächen. Ein Foto hilft uns, das passende Material mitzubringen.',
                details: ['Prüfung vor Ort', 'Ersatzteile oder Nachbau', 'Abrechnung nach Aufwand'],
                href: '/kontakt?thema=Reparatur',
                label: 'Schaden melden',
              },
              {
                title: 'Warten',
                text: 'Bewegliche Teile prüfen, nachstellen und schmieren, Verschleiß notieren und rechtzeitig ersetzen.',
                details: ['Vereinbarter Rhythmus', 'Protokoll je Termin'],
                href: '/kontakt?thema=Wartung',
                label: 'Wartung anfragen',
              },
            ]),
          },
        },
        {
          id: 'services-material',
          type: 'split',
          name: 'Bild und Text',
          design: { theme: 'soft', imageSide: 'right' },
          content: {
            heading: 'Material zum Anfassen.',
            text: 'Holz, Stein und Oberflächen wirken auf dem Bildschirm anders als im Raum. Deshalb bringen wir Muster mit oder zeigen sie Ihnen in der Werkstatt.',
            image: art('materials'),
            primaryLabel: 'Werkstatt besuchen',
            primaryHref: '/kontakt?thema=Besuch%20in%20der%20Werkstatt',
          },
        },
      ],
    },
    'ueber-uns': {
      opening: {
        heading: 'Ein Betrieb, den man erreicht.',
        text: 'Werkstatt, Büro und Baustelle liegen bei uns in wenigen Händen. Das macht Absprachen kurz.',
        image: 'toolWall',
        layout: 'split',
        side: 'left',
      },
      sections: [
        {
          id: 'about-idea',
          type: 'statement',
          name: 'Große Aussage',
          design: { theme: 'accent' },
          content: {
            heading: 'Wir bauen so, dass man es später noch reparieren kann.',
            text: 'Schrauben statt Kleber, Standardmaße statt Sonderteile, Pläne für die nächste Person, die daran arbeitet.',
          },
        },
        {
          id: 'about-story',
          type: 'split',
          name: 'Bild und Text',
          design: { theme: 'light', imageSide: 'right' },
          content: {
            heading: 'Werkstatt und Baustelle.',
            text: 'Was sich vorbereiten lässt, entsteht in der Werkstatt. Vor Ort geht es dann schneller, leiser und mit weniger Staub.',
            image: art('workshop'),
          },
        },
        {
          id: 'about-team',
          type: 'team',
          name: 'Team',
          design: { theme: 'soft', columns: 3 },
          content: {
            heading: 'Mit wem Sie sprechen.',
            items: workshopTeam(),
          },
        },
      ],
    },
    team: {
      opening: {
        heading: 'Wer zu Ihnen kommt.',
        text: 'Sie wissen vor dem Termin, wer klingelt.',
        image: 'conversation',
        layout: 'bento',
      },
      sections: [
        {
          id: 'team-list',
          type: 'team',
          name: 'Team',
          design: { theme: 'light', columns: 3 },
          content: { heading: 'Projektleitung, Werkstatt, Büro.', items: workshopTeam() },
        },
      ],
    },
    projekte: {
      opening: {
        heading: 'Fertige Arbeiten.',
        text: 'Beispielprojekte aus Innenausbau, Umbau und Möbelbau.',
        image: 'glassCorridor',
        layout: 'panorama',
      },
      sections: [
        {
          id: 'projects-gallery',
          type: 'project-index',
          name: 'Filterbare Projektübersicht',
          design: { theme: 'light', columns: 2, width: 'full' },
          content: {
            heading: 'Nach Art der Arbeit.',
            items: entries('project', [
              {
                title: 'Treppenhaus im Altbau',
                meta: 'Innenausbau',
                text: 'Beispielprojekt: Stufen aus Naturstein, Wand aus Holzlamellen.',
                image: art('architecture'),
              },
              {
                title: 'Haus am Hang',
                meta: 'Umbau',
                text: 'Beispielprojekt: Fassade und Fenster eines Wohnhauses.',
                image: art('house'),
              },
              {
                title: 'Empfang aus Holz und Glas',
                meta: 'Möbel',
                text: 'Beispielprojekt: Einbauten nach Maß für einen offenen Raum.',
                image: art('lounge'),
              },
              {
                title: 'Besprechung in der alten Halle',
                meta: 'Umbau',
                text: 'Beispielprojekt: Trennwände aus Stahl und Glas.',
                image: art('loft'),
              },
              {
                title: 'Regal für Muster',
                meta: 'Möbel',
                text: 'Beispielprojekt: Raumhohes Regal für eine Materialsammlung.',
                image: art('materials'),
              },
            ]),
          },
        },
      ],
    },
    ablauf: {
      opening: {
        heading: 'Vom Anruf bis zur Übergabe.',
        text: 'Was wann passiert und was wir dafür von Ihnen brauchen.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'process-steps',
          type: 'timeline',
          name: 'Zeitleiste',
          design: { theme: 'light' },
          content: {
            heading: 'Die Stationen.',
            items: entries('station', [
              {
                meta: 'Am Telefon',
                title: 'Anruf',
                text: 'Sie schildern, was ansteht. Hilfreich sind Maße, Fotos und ein Wunschtermin.',
              },
              {
                meta: 'Bei Ihnen',
                title: 'Termin vor Ort',
                text: 'Wir messen, prüfen den Zustand und besprechen Möglichkeiten und Material.',
              },
              {
                meta: 'Schriftlich',
                title: 'Angebot',
                text: 'Jede Position steht einzeln darin, dazu Beginn und voraussichtliche Dauer.',
              },
              {
                meta: 'In der Werkstatt',
                title: 'Vorbereitung',
                text: 'Zeichnung zur Freigabe, Zuschnitt und Vormontage. Danach steht der Einbautermin fest.',
              },
              {
                meta: 'Bei Ihnen',
                title: 'Einbau und Übergabe',
                text: 'Wir bauen ein, räumen auf und gehen das Ergebnis mit Ihnen durch.',
              },
            ]),
          },
        },
        {
          id: 'process-faq',
          type: 'faq',
          name: 'Häufige Fragen',
          design: { theme: 'soft' },
          content: {
            heading: 'Während der Arbeiten.',
            items: entries('process-faq', [
              {
                title: 'Muss ich die ganze Zeit zu Hause sein?',
                text: 'Nein. Beim Beginn und bei der Übergabe sollten wir uns sehen, dazwischen genügt Zugang zu den Räumen.',
              },
              {
                title: 'Was passiert, wenn unterwegs etwas auftaucht?',
                text: 'Wir rufen an, zeigen Ihnen den Befund und nennen die Mehrkosten, bevor wir weiterarbeiten.',
              },
              {
                title: 'Wer räumt auf?',
                text: 'Wir. Verschnitt und alte Teile nehmen wir mit, wenn es so vereinbart ist.',
              },
            ]),
          },
        },
      ],
    },
    kontakt: {
      opening: {
        heading: 'Am schnellsten geht es am Telefon.',
        text: 'Oder schreiben Sie uns, was ansteht. Fotos und Maße helfen.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'contact-form',
          type: 'contact',
          name: 'Kontakt',
          design: { theme: 'light' },
          content: { heading: 'Worum geht es?', text: 'Wir melden uns mit einem Terminvorschlag zurück.' },
        },
      ],
    },
  };
}

/**
 * Example works of the portfolio. Each one is a line of the directory on the start page and has a page of its own: the
 * picture grows into its opening, a thought, a second picture with a decision, then the way to the other works.
 */
const works = [
  {
    slug: 'lesesaal',
    title: 'Lesesaal',
    meta: 'Raum',
    text: 'Naturstein, Eiche und Tageslicht für eine kleine Bibliothek.',
    image: 'readingRoom',
    opening: 'architecture',
    thought: [
      'Wer hier sitzt, soll die Zeit vergessen.',
      'Der alte Saal war dunkel und laut. Jetzt führt eine breite Treppe aus Naturstein ins Licht, Holzlamellen nehmen den Hall aus dem Raum, und an den Tischen am Fenster reicht lange das Tageslicht.',
    ],
    decision: [
      'sketch',
      'Erst das Licht, dann die Tische.',
      'Die Plätze liegen dort, wo vormittags keine Sonne blendet. Das Regal trennt den Saal vom Eingang, ohne ihn zu schließen.',
    ],
  },
  {
    slug: 'drei-vasen',
    title: 'Drei Vasen',
    meta: 'Objekt',
    text: 'Steinzeug in einer Glasur, jede Form einmal abgewandelt.',
    image: 'ceramics',
    thought: [
      'Eine Form, dreimal anders.',
      'Gleicher Ton, gleiche Glasur, gleicher Brand. Verändert wird nur die Schulter: einmal rund, einmal steil, einmal gestreckt. Zusammen ergeben sie eine Reihe, einzeln trägt jede einen Zweig.',
    ],
    decision: [
      'pottery',
      'Gedreht, nicht gegossen.',
      'Jedes Stück entsteht auf der Scheibe. Kleine Abweichungen bleiben stehen, an ihnen erkennt man die Hand.',
    ],
  },
  {
    slug: 'buch-und-glas',
    title: 'Buch und Glas',
    meta: 'Buch',
    text: 'Ein Fotobuch, das sich Zeit für eine einzige Treppe nimmt.',
    image: 'editorial',
    thought: [
      'Ein Bild je Doppelseite, sonst nichts.',
      'Das Buch zeigt eine Treppe über einen Tag hinweg. Die Schrift tritt zurück, das Papier ist warm und matt, damit die Schatten nicht glänzen.',
    ],
    decision: [
      'planning',
      'Die Reihenfolge entsteht am Tisch.',
      'Alle Bögen liegen nebeneinander, bis die Abfolge stimmt. Danach kommen Satzspiegel, Papier und Bindung.',
    ],
  },
  {
    slug: 'haus-am-baum',
    title: 'Haus am Baum',
    meta: 'Raum',
    text: 'Ein Wohnhaus, das einem alten Eukalyptus Platz macht.',
    image: 'house',
    thought: [
      'Der Baum war zuerst da.',
      'Das Haus knickt um den Stamm, statt ihn zu fällen. So bekommt jedes Zimmer einen Blick in die Krone und die Terrasse im Sommer Schatten.',
    ],
    decision: [
      'lounge',
      'Innen geht das Holz weiter.',
      'Einbauten, Türen und Fensterrahmen sind aus demselben hellen Holz. Das hält die offenen Räume zusammen.',
    ],
  },
  {
    slug: 'fassade',
    title: 'Fassade',
    meta: 'Raum',
    text: 'Metallbänder, die sich mit dem Licht bewegen.',
    image: 'facade',
    thought: [
      'Eine Wand wie ein Vorhang.',
      'Geflochtene Bänder aus Metall legen sich um das Gebäude. Aus der Nähe sieht man, wie sie sich überlappen, aus der Ferne nur noch die Welle.',
    ],
    decision: [
      'glassCorridor',
      'Dahinter bleibt es hell.',
      'Die Lücken im Geflecht lassen Tageslicht in die Flure. Innen teilen Glaswände den Raum, damit es weit kommt.',
    ],
  },
];

/** The lines of a directory of works, without the work whose page it closes; the next one comes first. */
export const workEntries = (without = '') => {
  const at = works.findIndex(work => work.slug === without);
  return [...works.slice(at + 1), ...works.slice(0, Math.max(0, at))].map(({ slug, title, meta, text, image }) => ({
    id: slug,
    title,
    meta,
    text,
    image: art(image),
    href: '/projekte/' + slug,
  }));
};

/** @returns {Pages} */
function portfolio() {
  const pages = {
    projekte: {
      title: 'Arbeiten',
      opening: {
        heading: 'Alle Arbeiten.',
        text: 'Beispielprojekte aus Raum, Objekt und Buch.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'projects-gallery',
          type: 'project-index',
          name: 'Filterbare Projektübersicht',
          design: { theme: 'light', width: 'full' },
          content: { heading: '', items: workEntries() },
        },
      ],
    },
    leistungen: {
      opening: {
        heading: 'Vom Raum bis zur Buchseite.',
        text: 'Einzeln beauftragt oder zusammen. Jeder Auftrag beginnt mit einem Gespräch und einem schriftlichen Angebot.',
        image: 'planning',
      },
      sections: [
        {
          id: 'services-cards',
          type: 'editorial-index',
          name: 'Leistungen im Einzelnen',
          design: { theme: 'light' },
          content: {
            heading: 'Was ich übernehme.',
            items: entries('scope', [
              {
                title: 'Räume',
                text: 'Bestand aufnehmen, Grundriss ordnen, Licht, Material und Möbel festlegen. Auf Wunsch begleite ich auch den Umbau.',
                details: ['Bestandsaufnahme und Skizzen', 'Material- und Farbkonzept', 'Möblierung und Lichtplanung'],
                image: art('lounge'),
                href: '/kontakt?thema=Raumkonzept',
                label: 'Raum besprechen',
              },
              {
                title: 'Objekte',
                text: 'Gefäße, Leuchten und Möbel in kleiner Auflage. Wir entscheiden am Muster, danach entsteht die Serie.',
                details: ['Entwurf und Werkzeichnung', 'Muster zum Anfassen', 'Begleitung der Fertigung'],
                image: art('workshop'),
                href: '/kontakt?thema=Objekt',
                label: 'Objekt besprechen',
              },
              {
                title: 'Bücher',
                text: 'Kataloge, Bildbände und Broschüren: von der Bildauswahl über den Satz bis zum Andruck.',
                details: ['Bildfolge und Satzspiegel', 'Papier und Bindung', 'Druckabnahme'],
                image: art('editorial'),
                href: '/kontakt?thema=Buch',
                label: 'Buch besprechen',
              },
              {
                title: 'Fotografie',
                text: 'Aufnahmen von Räumen, Objekten und Arbeitsschritten für Website, Druck und Presse.',
                details: ['Vorbesprechung und Bildliste', 'Aufnahmen vor Ort', 'Bearbeitung und Nutzungsrechte'],
                image: art('poppies'),
                href: '/kontakt?thema=Fotografie',
                label: 'Termin besprechen',
              },
            ]),
          },
        },
        {
          id: 'services-process',
          type: 'steps',
          name: 'Ablauf',
          design: { theme: 'dark', columns: 4 },
          content: {
            heading: 'So entsteht ein Projekt.',
            items: entries('step', [
              {
                title: 'Kennenlernen',
                text: 'Sie erzählen, worum es geht. Ich frage nach Ziel, Zeitrahmen und dem, was schon da ist.',
              },
              {
                title: 'Konzept',
                text: 'Ein erster Entwurf zeigt die Richtung. Wir entscheiden, was weiterverfolgt wird.',
              },
              { title: 'Ausarbeitung', text: 'Ich arbeite aus, was wir gewählt haben, und zeige Zwischenstände.' },
              {
                title: 'Übergabe',
                text: 'Sie erhalten alle vereinbarten Dateien und Pläne. Nutzungsrechte stehen schriftlich fest.',
              },
            ]),
          },
        },
      ],
    },
    'ueber-uns': {
      title: 'Über mich',
      opening: {
        heading: 'Ich fange beim Material an.',
        text: 'Gestaltung und Fotografie, von der ersten Skizze bis zur Übergabe aus einer Hand.',
        image: 'windowDesk',
      },
      sections: [
        {
          id: 'about-story',
          type: 'split',
          name: 'Bild und Text',
          design: { theme: 'light', imageSide: 'right' },
          content: {
            heading: 'Muster auf den Tisch.',
            text: 'Stein, Holz und Papier liegen in meinem Regal, bevor sie in einem Entwurf auftauchen. Entschieden wird mit den Proben in der Hand, nicht am Bildschirm.',
            image: art('materials'),
          },
        },
        {
          id: 'about-idea',
          type: 'statement',
          name: 'Große Aussage',
          design: { theme: 'dark' },
          content: {
            heading: 'Weniger Dinge, die länger bleiben.',
            text: 'Ich frage zuerst, was schon da ist. Oft genügt es, etwas freizulegen, zu reparieren oder besser zu beleuchten. Neues entsteht dort, wo es fehlt.',
          },
        },
        {
          id: 'about-team',
          type: 'team',
          name: 'Ansprechperson',
          design: { theme: 'light', columns: 3 },
          content: {
            heading: 'Mit wem Sie sprechen.',
            items: entries('person', [
              {
                title: 'Vorname Nachname',
                meta: 'Gestaltung und Fotografie, Beispielprofil',
                text: 'Ich nehme Ihre Anfrage an, entwerfe selbst und bin bis zur Übergabe Ihr Gegenüber.',
                image: personImage(0),
                href: '/kontakt',
                label: 'Kontakt aufnehmen',
              },
            ]),
          },
        },
      ],
    },
    team: null,
    ablauf: {
      opening: {
        heading: 'Von der Skizze zur Übergabe.',
        text: 'Was wann passiert und wobei ich Sie brauche.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'process-steps',
          type: 'timeline',
          name: 'Zeitleiste',
          design: { theme: 'light' },
          content: {
            heading: 'Die Stationen.',
            items: entries('station', [
              {
                meta: 'Gespräch',
                title: 'Kennenlernen',
                text: 'Sie schildern Ihr Vorhaben. Hilfreich sind Fotos, Pläne und ein Wunschtermin.',
              },
              {
                meta: 'Schriftlich',
                title: 'Angebot',
                text: 'Umfang, Honorar und Zeitplan stehen fest, bevor ich beginne.',
              },
              {
                meta: 'Am Tisch',
                title: 'Konzept',
                text: 'Skizzen und Muster zeigen die Richtung. Wir wählen gemeinsam.',
              },
              {
                meta: 'Im Atelier',
                title: 'Ausarbeitung',
                text: 'Aus dem Konzept werden Pläne, Dateien und Druckvorlagen. Sie sehen Zwischenstände.',
              },
              {
                meta: 'Bei Ihnen',
                title: 'Übergabe',
                text: 'Ich übergebe, was vereinbart war, und bleibe für Rückfragen da.',
              },
            ]),
          },
        },
      ],
    },
    kontakt: {
      opening: {
        heading: 'Erzählen Sie mir davon.',
        text: 'Worum geht es, was gibt es schon, und bis wann soll es fertig sein?',
        layout: 'compact',
      },
      sections: [
        {
          id: 'contact-form',
          type: 'contact',
          name: 'Kontakt',
          design: { theme: 'light' },
          content: {
            heading: 'Ein paar Sätze genügen.',
            text: 'Ich antworte mit ersten Fragen und einem Terminvorschlag.',
          },
        },
      ],
    },
  };
  for (const [index, { slug, title, meta, text, image, opening, thought, decision }] of works.entries())
    pages['projekte/' + slug] = {
      title,
      opening: { heading: title, text, image: opening ?? image, facts: [meta, 'Beispielprojekt'] },
      sections: [
        {
          id: slug + '-idee',
          type: 'statement',
          name: 'Gedanke',
          design: { theme: 'light' },
          content: { heading: thought[0], text: thought[1] },
        },
        {
          id: slug + '-entscheidung',
          type: 'split',
          name: 'Bild und Text',
          design: { theme: index % 2 ? 'soft' : 'dark', imageSide: index % 2 ? 'left' : 'right' },
          content: { heading: decision[1], text: decision[2], image: art(decision[0]) },
        },
        {
          id: slug + '-weitere',
          type: 'project-index',
          name: 'Weitere Arbeiten',
          design: { theme: 'light', width: 'full' },
          content: { heading: 'Weitere Arbeiten.', items: workEntries(slug) },
        },
      ],
    };
  return pages;
}

/** @returns {Pages} */
function consulting() {
  return {
    leistungen: {
      opening: {
        heading: 'Was Sie beauftragen können.',
        text: 'Ein einzelner Termin, eine Auswertung oder eine Begleitung über mehrere Etappen.',
        image: 'glassCorridor',
      },
      sections: [
        {
          id: 'services-cards',
          type: 'editorial-index',
          name: 'Leistungen im Einzelnen',
          design: { theme: 'light' },
          content: {
            heading: 'Unsere Felder.',
            items: entries('scope', [
              {
                title: 'Zahlen',
                text: 'Wir bereiten Kosten, Varianten und Finanzierung so auf, dass man sie nebeneinander sieht.',
                details: ['Kostenvergleich', 'Investitionsplan', 'Unterlagen für Bank und Förderstelle'],
                image: art('keyboard'),
                href: '/kontakt?thema=Kosten%20vergleichen',
                label: 'Zahlen besprechen',
              },
              {
                title: 'Nachfolge',
                text: 'In der Familie, an Mitarbeitende oder nach außen: Wir ordnen Fragen, Beteiligte und Zeitrahmen der Übergabe.',
                details: [
                  'Gespräche mit allen Beteiligten',
                  'Zeitplan der Übergabe',
                  'Abstimmung mit Steuer und Recht',
                ],
                image: art('workshop'),
                href: '/kontakt?thema=Nachfolge%20regeln',
                label: 'Nachfolge besprechen',
              },
              {
                title: 'Organisation',
                text: 'Wer macht was, und wer springt ein? Wir legen Abläufe und Zuständigkeiten so fest, dass der Alltag ruhiger läuft.',
                details: ['Aufgaben und Vertretung', 'Übergaben im Tagesgeschäft', 'Einarbeitung'],
                image: art('teamWorkshop'),
                href: '/kontakt?thema=Abl%C3%A4ufe%20ordnen',
                label: 'Abläufe besprechen',
              },
              {
                title: 'Vorhaben',
                text: 'Umbau, Anschaffung oder neuer Standort: Wir planen die Etappen und halten nach, was offen ist.',
                details: ['Etappenplan mit Terminen', 'Regelmäßige Rücksprache', 'Dokumentation zum Schluss'],
                image: art('loft'),
                href: '/kontakt?thema=Vorhaben%20begleiten',
                label: 'Vorhaben schildern',
              },
            ]),
          },
        },
        {
          id: 'services-offer',
          type: 'split',
          name: 'Bild und Text',
          design: { theme: 'dark', imageSide: 'right' },
          content: {
            heading: 'Erst ein Gespräch, dann ein Angebot.',
            text: 'Im ersten Gespräch klären wir, was Sie brauchen und was nicht. Danach steht schriftlich fest, was wir tun, wie lange es dauert und was es kostet.',
            image: art('planning'),
            primaryLabel: 'Gespräch vereinbaren',
            primaryHref: '/kontakt?thema=Erstgespr%C3%A4ch',
          },
        },
      ],
    },
    'ueber-uns': {
      opening: {
        heading: 'Wir kommen in den Betrieb.',
        text: 'Beraten lässt sich nur, was man gesehen hat. Deshalb beginnen wir vor Ort.',
        image: 'toolWall',
      },
      sections: [
        {
          id: 'about-idea',
          type: 'statement',
          name: 'Große Aussage',
          design: { theme: 'accent' },
          content: {
            heading: 'Wir sagen auch, wenn sich etwas nicht lohnt.',
            text: 'Sie sollen nach der Beratung allein weiterkommen. Deshalb schreiben wir auf, wie wir gerechnet haben, und lassen Ihnen alle Unterlagen da.',
          },
        },
        {
          id: 'about-story',
          type: 'split',
          name: 'Bild und Text',
          design: { theme: 'light', imageSide: 'left' },
          content: {
            heading: 'Erst die Zahlen, dann die Meinung.',
            text: 'Wir sehen uns Abläufe, Bücher und Verträge an und reden mit den Menschen, die täglich damit arbeiten. Eine Empfehlung gibt es erst, wenn beides zusammenpasst.',
            image: art('windowDesk'),
            primaryLabel: 'Team kennenlernen',
            primaryHref: '/team',
          },
        },
      ],
    },
    team: {
      opening: {
        heading: 'Wer mit Ihnen am Tisch sitzt.',
        text: 'Sie wissen von Anfang an, wer rechnet, wer plant und wer ans Telefon geht.',
        image: 'conversation',
      },
      // The face row on the start page shows the people of this page.
      sections: [
        {
          id: 'team-list',
          type: 'team',
          name: 'Team',
          design: { theme: 'light', columns: 4 },
          content: { heading: 'Unser Team.', items: exampleTeam() },
        },
      ],
    },
    projekte: {
      title: 'Beispiele',
      opening: {
        heading: 'Aus der Praxis.',
        text: 'Fiktive Beispiele dafür, wie ein Auftrag abläuft und was am Ende vorliegt.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'projects-gallery',
          type: 'project-stage',
          name: 'Projektgalerie',
          design: { theme: 'light', width: 'full' },
          content: {
            heading: '',
            items: entries('case', [
              {
                title: 'Werkstattübergabe',
                meta: 'Nachfolge',
                text: 'Zwei Mitarbeitende übernehmen: Gespräche, Unterlagen und Zeitplan in Etappen.',
                image: art('toolWall'),
                href: '/kontakt?thema=Nachfolge%20regeln',
              },
              {
                title: 'Neuer Standort',
                meta: 'Vorhaben',
                text: 'Mehrere Adressen im Vergleich und ein Umzug bei laufendem Betrieb.',
                image: art('facade'),
                href: '/kontakt?thema=Vorhaben%20begleiten',
              },
              {
                title: 'Maschinenkauf',
                meta: 'Zahlen',
                text: 'Kaufen, leasen oder warten: alle Kosten über die ganze Laufzeit nebeneinander.',
                image: art('sparks'),
                href: '/kontakt?thema=Kosten%20vergleichen',
              },
              {
                title: 'Schichtplan',
                meta: 'Organisation',
                text: 'Zuständigkeit und Vertretung so geregelt, dass Urlaub planbar wird.',
                image: art('loft'),
                href: '/kontakt?thema=Abl%C3%A4ufe%20ordnen',
              },
            ]),
          },
        },
      ],
    },
    ablauf: {
      opening: {
        heading: 'Vom Anruf zur Entscheidung.',
        text: 'Was wann passiert und was wir dafür von Ihnen brauchen.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'process-steps',
          type: 'timeline',
          name: 'Zeitleiste',
          design: { theme: 'light' },
          content: {
            heading: 'Die Stationen.',
            items: entries('station', [
              {
                meta: 'Am Telefon',
                title: 'Erstgespräch',
                text: 'Sie schildern die Ausgangslage. Wir fragen nach und sagen, ob wir die Richtigen sind.',
              },
              {
                meta: 'Schriftlich',
                title: 'Angebot',
                text: 'Umfang, Honorar und Zeitplan stehen fest, bevor wir beginnen.',
              },
              {
                meta: 'Bei Ihnen',
                title: 'Bestandsaufnahme',
                text: 'Wir sehen uns den Betrieb an, sprechen mit den Beteiligten und sammeln die Unterlagen.',
              },
              {
                meta: 'Am Schreibtisch',
                title: 'Auswertung',
                text: 'Wir rechnen die Varianten durch und schreiben auf, was für und was gegen jede spricht.',
              },
              {
                meta: 'Am Tisch',
                title: 'Entscheidung',
                text: 'Sie wählen. Wir halten fest, wer als Nächstes was tut, und begleiten Sie auf Wunsch weiter.',
              },
            ]),
          },
        },
        {
          id: 'process-prepare',
          type: 'faq',
          name: 'Häufige Fragen',
          design: { theme: 'soft' },
          content: {
            heading: 'So bereiten Sie sich vor.',
            items: entries('prepare', [
              {
                title: 'Welche Unterlagen brauchen Sie?',
                text: 'Für das Erstgespräch keine. Danach helfen die letzten Abschlüsse, laufende Verträge und eine Übersicht der Aufgaben.',
              },
              {
                title: 'Wer sollte dabei sein?',
                text: 'Alle, die am Ende mitentscheiden. Oft genügt für den Anfang ein Gespräch zu zweit.',
              },
              {
                title: 'Was passiert mit unseren Daten?',
                text: 'Wir verwenden Ihre Unterlagen nur für Ihren Auftrag. Einzelheiten stehen im Angebot und in den Datenschutzhinweisen.',
              },
            ]),
          },
        },
      ],
    },
    kontakt: {
      opening: {
        heading: 'Erzählen Sie kurz, worum es geht.',
        text: 'Wir schlagen einen Termin vor und sagen Ihnen vorab, was Sie dafür brauchen.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'contact-form',
          type: 'contact',
          name: 'Kontakt',
          design: { theme: 'light' },
          content: { heading: 'Ihr Anliegen.', text: 'Ein paar Sätze genügen für den Anfang.' },
        },
      ],
    },
  };
}

/** @returns {Pages} */
function editorial() {
  return {
    leistungen: null,
    projekte: null,
    ablauf: null,
    team: null,
    'ueber-uns': {
      opening: {
        heading: 'Wir schreiben auf, was wir gesehen haben.',
        text: 'Eine kleine Redaktion, die lieber einmal mehr hinfährt.',
        image: 'windowDesk',
      },
      sections: [
        {
          id: 'about-idea',
          type: 'statement',
          name: 'Große Aussage',
          design: { theme: 'accent' },
          content: {
            heading: 'Was uns nicht neugierig macht, lassen wir weg.',
            text: 'Wir berichten über Handwerk, Gärten und Räume, über Leute, die etwas können, und über Gegenstände, die geblieben sind. Kein Wettlauf um die schnellste Nachricht.',
          },
        },
        {
          id: 'about-way',
          type: 'editorial-index',
          name: 'So entsteht eine Geschichte',
          design: { theme: 'light' },
          content: {
            heading: 'So entsteht eine Geschichte.',
            items: entries('way', [
              { title: 'Hinfahren', text: 'Wir sehen uns den Ort an, bevor wir Fragen aufschreiben.' },
              {
                title: 'Zuhören',
                text: 'Wer dort arbeitet, erzählt. Wir fragen nach, bis wir es selbst erklären könnten.',
              },
              {
                title: 'Prüfen',
                text: 'Namen, Maße und Abläufe lesen die Beteiligten gegen. Über die Bewertung entscheiden wir.',
              },
            ]),
          },
        },
        {
          id: 'about-team',
          type: 'team',
          name: 'Redaktion',
          design: { theme: 'soft', columns: 3 },
          content: {
            heading: 'Die Redaktion.',
            items: entries('person', [
              {
                title: 'Vorname Nachname',
                meta: 'Redaktionsleitung · Beispielprofil',
                text: 'Plant die Themen und nimmt Vorschläge entgegen.',
                image: personImage(0),
              },
              {
                title: 'Vorname Nachname',
                meta: 'Text und Recherche · Beispielprofil',
                text: 'Fährt hin, fragt nach und schreibt auf.',
                image: personImage(1),
              },
              {
                title: 'Vorname Nachname',
                meta: 'Fotografie · Beispielprofil',
                text: 'Fotografiert vor Ort und wählt die Bilder aus.',
                image: personImage(2),
              },
            ]),
          },
        },
      ],
    },
    mitmachen: {
      title: 'Mitmachen',
      opening: {
        heading: 'Was sollen wir uns ansehen?',
        text: 'Eine Werkstatt, ein Garten, ein Gegenstand: Oft beginnt eine Geschichte mit einem Hinweis.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'join-ways',
          type: 'editorial-index',
          name: 'Möglichkeiten',
          design: { theme: 'light' },
          content: {
            heading: '',
            items: entries('join', [
              {
                title: 'Vorschlagen',
                text: 'Sie kennen jemanden, den wir besuchen sollten? Ein paar Sätze und ein Ort genügen.',
                href: '/kontakt?thema=Themenvorschlag',
                label: 'Thema schicken',
              },
              {
                title: 'Mitschreiben',
                text: 'Sie schreiben oder fotografieren selbst. Schicken Sie uns eine Idee und zwei Arbeitsproben.',
                href: '/kontakt?thema=Mitarbeit',
                label: 'Idee schicken',
              },
              {
                title: 'Kooperieren',
                text: 'Anzeigen und gemeinsame Ausgaben kennzeichnen wir. Auf Berichte haben sie keinen Einfluss.',
                href: '/kontakt?thema=Kooperation',
                label: 'Kooperation anfragen',
              },
            ]),
          },
        },
        {
          id: 'join-faq',
          type: 'faq',
          name: 'Häufige Fragen',
          design: { theme: 'soft' },
          content: {
            heading: 'Bevor Sie schreiben.',
            items: entries('join-question', [
              {
                title: 'Was gehört in einen Vorschlag?',
                text: 'Worum es geht, wo es ist und warum Sie dabei an uns gedacht haben. Fotos vom Telefon helfen.',
              },
              {
                title: 'Bekomme ich eine Antwort?',
                text: 'Ja, auch wenn ein Thema gerade nicht passt.',
              },
              {
                title: 'Wer darf den Text vorher lesen?',
                text: 'Die Beteiligten prüfen Namen, Maße und Abläufe. Die Bewertung bleibt bei der Redaktion.',
              },
            ]),
          },
        },
      ],
    },
    kontakt: {
      opening: {
        heading: 'Schreiben Sie der Redaktion.',
        text: 'Vorschläge, Fragen, Korrekturen: Alles landet bei denselben Leuten.',
        layout: 'compact',
      },
      sections: [
        {
          id: 'contact-form',
          type: 'contact',
          name: 'Kontakt',
          design: { theme: 'light' },
          content: { heading: 'Ihre Nachricht.', text: 'Nennen Sie uns gern einen Ort und eine Telefonnummer.' },
        },
      ],
    },
  };
}

const profiles = { services, portfolio, consulting, editorial };

/**
 * Opening and sections of the inner pages of a profile, or nothing for a profile without its own pages.
 * @param {string} profile @returns {Pages | undefined}
 */
export const starterPages = profile => profiles[profile]?.();

/**
 * A creator website has its own look, so its inner pages keep the sections of the base content and only get their words:
 * by section id, the first one is the opening. `null` leaves a page out.
 * @type {Record<string, { title?: string, words: Record<string, object> } | null>}
 */
export const creatorPages = {
  'ueber-uns': null,
  team: null,
  projekte: null,
  ablauf: null,
  leistungen: {
    title: 'Zusammenarbeit',
    words: {
      'services-hero': {
        heading: 'Was wir zusammen\nmachen können.',
        text: 'Drei Beispiele für eine Kooperation. Umfang und Preis klären wir, bevor es losgeht.',
      },
      'services-cards': {
        heading: 'Zum Beispiel so.',
        text: '',
        items: entries('service', [
          {
            title: 'Ein Beitrag',
            text: 'Ein Video oder ein Post zu deinem Produkt, als Werbung gekennzeichnet.',
            href: '/media-kit',
            label: 'Beitrag anfragen',
            icon: 'Video',
          },
          {
            title: 'Eine Reihe',
            text: 'Mehrere Inhalte zu einem Thema, über einige Wochen verteilt.',
            href: '/media-kit',
            label: 'Reihe anfragen',
            icon: 'CalendarDays',
          },
          {
            title: 'Ein Termin',
            text: 'Livestream, Gespräch oder Auftritt vor Ort.',
            href: '/media-kit',
            label: 'Termin anfragen',
            icon: 'MessagesSquare',
          },
        ]),
      },
      'services-cta': {
        heading: 'Was hast du vor?',
        text: '',
        primaryLabel: 'Kooperation anfragen',
        primaryHref: '/media-kit',
      },
    },
  },
  kontakt: {
    words: {
      'contact-hero': { heading: 'Schreib mir.', text: 'Fragen, Ideen und Feedback landen direkt bei mir.' },
      'contact-form': {
        heading: 'Deine Nachricht.',
        text: 'Für Kooperationen gibt es ein eigenes Formular im Media Kit.',
        contactCopy: { hoursHeading: 'So erreichst du mich' },
      },
    },
  },
};
