// LINDENKONTOR: a fictitious tax office on the services profile. Every block is a regular CMS section; the people of
// the face row come from the team page and the checklist on the entrance photo from the topics of the topic search.
const photo = (file, alt, width, height, position = '50% 50%') => ({
  src: '/media/example/' + file,
  alt,
  width,
  height,
  position,
});

const desk = photo(
  'unterlagen.webp',
  'Eine Hand mit Kugelschreiber ergänzt ein Formular auf einem dunklen Schreibtisch.',
  1600,
  1068,
  '50% 50%',
);
const conversation = {
  src: '/placeholders/visual-starter/gespraech.webp',
  srcSet: '/placeholders/visual-starter/gespraech-compact.webp 720w, /placeholders/visual-starter/gespraech.webp 1600w',
  alt: 'Gespräch am Besprechungstisch: Eine Person erklärt mit beiden Händen, daneben ein aufgeklappter Laptop',
  width: 1600,
  height: 1066,
  position: '0% 50%',
};

const people = [
  [
    'henrik-lorenz',
    'Henrik Lorenz',
    'Steuerberater, Kanzleiinhaber',
    'Berät Selbständige und kleine Betriebe und unterschreibt Erklärungen und Abschlüsse.',
    photo(
      'henrik-lorenz.webp',
      'Porträt eines Mannes mit grauem Haar, Brille und dunkelgrünem Polohemd vor grauem Hintergrund.',
      586,
      733,
    ),
  ],
  [
    'mara-stein',
    'Mara Stein',
    'Steuerberaterin',
    'Zuständig für Einkommensteuer, Familien und Vermietung. Führt die meisten Erstgespräche.',
    photo(
      'mara-stein.webp',
      'Porträt einer lächelnden Frau mit hochgestecktem dunklem Haar und weißem T-Shirt vor hellem Hintergrund.',
      640,
      800,
    ),
  ],
  [
    'jonas-albrecht',
    'Jonas Albrecht',
    'Steuerfachwirt, Buchhaltung',
    'Bucht die laufenden Belege und bereitet Umsatzsteuer-Voranmeldungen vor.',
    photo(
      'jonas-albrecht.webp',
      'Porträt eines Mannes mit dunklem Haar, grauem Pullover und hellblauem Hemdkragen.',
      640,
      800,
      '50% 0%',
    ),
  ],
  [
    'lea-hoffmann',
    'Lea Hoffmann',
    'Lohnbuchhaltung',
    'Rechnet Löhne ab und meldet neue Mitarbeitende bei Kasse und Finanzamt an.',
    photo(
      'lea-hoffmann.webp',
      'Porträt einer lachenden Frau mit langem dunklem Haar und rotem Oberteil.',
      640,
      800,
      '50% 0%',
    ),
  ],
  [
    'clara-winter',
    'Clara Winter',
    'Kanzleiorganisation',
    'Nimmt Anfragen entgegen, vergibt Termine und erinnert an fehlende Unterlagen.',
    photo('clara-winter.webp', 'Porträt einer Frau mit rotbraunem Haar vor einem See und bewaldeten Hügeln.', 586, 733),
  ],
];

// Topics in the visitors' words. `details` lists what to bring; the checklist on the entrance photo reads it.
const topics = [
  [
    'einkommensteuer',
    'Privat',
    'Einkommensteuer erklären',
    'FileText',
    'Für Angestellte, Familien und Rentner: Wir erstellen die Erklärung und prüfen den Bescheid.',
    ['Steuererklärung', 'Lohnsteuer', 'Erstattung', 'Rente'],
    [
      'Lohnsteuerbescheinigung',
      'Belege für Fahrten und Arbeitsmittel',
      'Nachweise zu Kindern und Betreuung',
      'Letzter Steuerbescheid',
    ],
  ],
  [
    'vermietung',
    'Privat',
    'Wohnung vermieten',
    'Building2',
    'Mieteinnahmen, Nebenkosten und Abschreibung übersichtlich in der Anlage V.',
    ['Vermietung', 'Mieteinnahmen', 'Anlage V', 'Immobilie'],
    [
      'Mietverträge und Mieteingänge',
      'Nebenkostenabrechnung',
      'Rechnungen für Reparaturen',
      'Kaufvertrag oder Darlehensunterlagen',
    ],
  ],
  [
    'bescheid',
    'Privat',
    'Steuerbescheid prüfen',
    'Mail',
    'Wir vergleichen den Bescheid mit der Erklärung und sagen, ob sich ein Einspruch lohnt.',
    ['Einspruch', 'Bescheid', 'Frist', 'Finanzamt Brief'],
    ['Steuerbescheid mit Datum', 'Abgegebene Erklärung', 'Schreiben des Finanzamts'],
  ],
  [
    'gruendung',
    'Selbständig',
    'Selbständig machen',
    'BriefcaseBusiness',
    'Fragebogen zur steuerlichen Erfassung, Rechtsform und die ersten Monate Buchhaltung.',
    ['Gründung', 'Existenzgründung', 'Freiberufler', 'Steuernummer', 'Kleinunternehmer'],
    ['Geplante Tätigkeit und Starttermin', 'Erwarteter Umsatz im ersten Jahr', 'Gewerbeanmeldung, falls vorhanden'],
  ],
  [
    'umsatzsteuer',
    'Selbständig',
    'Umsatzsteuer anmelden',
    'ReceiptText',
    'Monatliche oder vierteljährliche Voranmeldung, pünktlich und mit Rückfragen nur, wenn nötig.',
    ['Mehrwertsteuer', 'Voranmeldung', 'UStVA', 'Vorsteuer'],
    ['Ausgangsrechnungen des Zeitraums', 'Eingangsrechnungen mit Vorsteuer', 'Kontoauszüge'],
  ],
  [
    'buchhaltung',
    'Selbständig',
    'Belege laufend buchen',
    'FolderOpen',
    'Sie laden Belege hoch oder bringen den Ordner; wir buchen und melden uns bei Lücken.',
    ['Buchhaltung', 'Belege', 'EÜR', 'Kontoauszüge'],
    ['Kontoauszüge', 'Eingangs- und Ausgangsrechnungen', 'Kassenbuch, falls vorhanden'],
  ],
  [
    'lohn',
    'Unternehmen',
    'Löhne abrechnen',
    'UsersRound',
    'Lohnabrechnung, Meldungen an Kassen und Finanzamt, Bescheinigungen am Jahresende.',
    ['Lohn', 'Gehalt', 'Minijob', 'Personal', 'Mitarbeitende'],
    ['Personalfragebogen', 'Arbeitsvertrag', 'Arbeitszeiten oder Stundenzettel'],
  ],
  [
    'abschluss',
    'Unternehmen',
    'Jahresabschluss erstellen',
    'FileCheck2',
    'Bilanz oder Einnahmenüberschussrechnung mit den Steuererklärungen des Betriebs.',
    ['Bilanz', 'Jahresabschluss', 'Gewinnermittlung', 'Betriebsprüfung'],
    ['Inventur oder Bestandsliste', 'Offene Forderungen und Verbindlichkeiten', 'Darlehens- und Leasingverträge'],
  ],
  [
    'nachfolge',
    'Unternehmen',
    'Betrieb übergeben',
    'Handshake',
    'Übergabe, Verkauf oder Schenkung: Wir rechnen Varianten durch und planen den Zeitpunkt.',
    ['Nachfolge', 'Übergabe', 'Verkauf', 'Schenkung', 'Erbschaft'],
    ['Letzte drei Jahresabschlüsse', 'Gesellschaftsvertrag', 'Vorstellungen zum Zeitplan'],
  ],
];

const advice = [
  [
    'bescheid',
    'Brief vom Finanzamt erhalten?',
    'Mail',
    '3 Minuten Lesezeit',
    'Ein Bescheid kann bestandskräftig werden, bevor Sie ihn genau gelesen haben. Wichtig ist das Datum.',
    [
      [
        'Welche Frist gilt?',
        'Ein Einspruch ist einen Monat nach Bekanntgabe möglich. Der Bescheid gilt drei Tage nach dem Datum auf dem Schreiben als bekannt gegeben.',
      ],
      [
        'Was prüfen wir zuerst?',
        'Ob alle Angaben aus der Erklärung übernommen wurden und an welchen Stellen das Finanzamt abweicht. Die Abweichungen stehen meist in den Erläuterungen am Ende.',
      ],
      [
        'Was schicken Sie uns?',
        'Den vollständigen Bescheid mit allen Seiten und, falls vorhanden, die abgegebene Erklärung. Ein Foto mit dem Smartphone genügt für die erste Einschätzung.',
      ],
    ],
  ],
  [
    'gruendung',
    'Gerade selbständig geworden?',
    'BriefcaseBusiness',
    '4 Minuten Lesezeit',
    'Nach der Anmeldung meldet sich das Finanzamt mit einem Fragebogen. Seine Angaben bestimmen, wie oft Sie Steuern vorauszahlen.',
    [
      [
        'Muss ich den Fragebogen selbst ausfüllen?',
        'Nein. Wir füllen ihn mit Ihnen aus und schätzen Umsatz und Gewinn so, dass die Vorauszahlungen zu Ihrem Start passen.',
      ],
      [
        'Kleinunternehmer oder nicht?',
        'Das hängt von Ihren Kunden und dem erwarteten Umsatz ab. Wir rechnen beide Wege mit Ihren Zahlen durch, bevor Sie sich festlegen.',
      ],
      [
        'Wie sammle ich Belege?',
        'Von Anfang an getrennt vom Privatkonto. Ein eigenes Konto und ein Ordner oder Upload pro Monat genügen.',
      ],
    ],
  ],
  [
    'belege',
    'Belege fürs Jahr sammeln?',
    'FolderOpen',
    '2 Minuten Lesezeit',
    'Wer übers Jahr sammelt, spart im Frühjahr Zeit. Diese drei Gewohnheiten helfen.',
    [
      [
        'Was gehört in die Sammlung?',
        'Alles, was mit Arbeit, Wohnung, Gesundheit, Kindern oder Spenden zu tun hat. Im Zweifel lieber einen Beleg zu viel.',
      ],
      [
        'Papier oder digital?',
        'Beides geht. Digitale Belege laden Sie hoch, Papier bringen Sie im Ordner vorbei. Wichtig ist nur, dass ein Jahr zusammenbleibt.',
      ],
      [
        'Wann ist Abgabe?',
        'Wenn wir die Erklärung erstellen, gilt eine längere Frist als bei der eigenen Abgabe. Wir nennen Ihnen den Termin für Ihr Jahr.',
      ],
    ],
  ],
];

export function compose(content, brief) {
  const home = content.pages.find(page => page.slug === '');
  const legal = content.pages.filter(page => ['impressum', 'datenschutz'].includes(page.slug));
  const base = {
    ...home.sections[0].design,
    headingTypeface: 'outfit',
    bodyTypeface: 'manrope',
    spacing: 'normal',
    radius: 22,
    animation: 'reveal',
    theme: 'light',
    width: 'wide',
    align: 'left',
  };
  const section = (id, type, name, fields, design = {}, anchor) => ({
    id,
    type,
    name,
    visible: true,
    ...(anchor ? { anchor } : {}),
    content: fields,
    design: { ...base, ...design },
  });
  const brand = brief.projectName;
  const page = (slug, title, description, sections) => ({
    id: 'lk-' + slug,
    slug,
    title,
    locale: 'de',
    seo: { title: title + ' | ' + brand, description, noindex: false },
    sections,
  });
  const config = content.config;
  const navigation = [
    { label: 'Themen', href: '/#themen' },
    { label: 'Team', href: '/team' },
    { label: 'Ratgeber', href: '/ratgeber' },
    { label: 'Kontakt', href: '/kontakt' },
  ];
  Object.assign(config, {
    name: brand,
    legalName: brief.legalName || brand,
    tagline: 'Steuerberatung',
    phone: brief.phone || '+49 000 000000',
    email: brief.email || 'hallo@example.invalid',
    footerText: 'Steuererklärung, Buchhaltung und Lohn für Angestellte, Selbständige und kleine Betriebe.',
    openingHours: [
      { day: 'Montag – Donnerstag', hours: '08:30–17:00 Uhr' },
      { day: 'Freitag', hours: '08:30–13:00 Uhr' },
    ],
    navigation,
    designVariant: 1,
  });
  Object.assign(config.theme, { ...brief.colors, font: 'manrope', radius: 22, presentation: 'services' });
  config.footer = {
    ...config.footer,
    brandText: brand,
    ctaLabel: 'Erstgespräch anfragen',
    ctaHref: '/kontakt',
    showAddress: true,
    showContact: true,
    showHours: true,
    navigationHeading: 'Kanzlei',
    columns: [{ id: 'kanzlei', title: 'Kanzlei', links: navigation }],
    copyright: '© {year} ' + brand,
  };
  if (config.blog) config.blog.showInNavigation = false;

  home.title = 'Start';
  home.seo = {
    title: brand + ' · Steuerberatung für Privat und Betrieb',
    noindex: false,
    image: desk.src,
    description:
      'Steuererklärung, Buchhaltung, Lohn und Jahresabschluss mit fester Ansprechperson. Thema suchen, Unterlagen vorbereiten und Erstgespräch anfragen.',
  };
  home.sections = [
    section(
      'lk-auftakt',
      'showcase-hero',
      'Einstieg mit Belegen',
      {
        heading: brief.hero?.heading ?? 'Steuern, geordnet.',
        subheading: 'Steuerkanzlei · fiktives Beispiel',
        text: brief.hero?.text ?? config.footerText,
        image: { ...desk },
        primaryLabel: 'Erstgespräch anfragen',
        primaryHref: '/kontakt',
        secondaryLabel: 'Thema suchen',
        secondaryHref: '#themen',
        liveStatus: true,
        items: [
          ['UserRound', 'Feste Ansprechperson'],
          ['FolderOpen', 'Belege digital oder auf Papier'],
          ['Video', 'Vor Ort oder per Video'],
        ].map(([icon, title], index) => ({ id: 'lk-beleg-' + (index + 1), icon, title, text: '' })),
      },
      { heroLayout: 'split', imageSide: 'right', theme: 'soft', spacing: 'compact' },
    ),
    section(
      'lk-themen',
      'topic-search',
      'Themen-Suche',
      {
        subheading: 'Neun häufige Anliegen',
        heading: 'Worum geht es bei Ihnen?',
        text: 'Suchen Sie in Ihren Worten, etwa nach „Minijob“ oder „Einspruch“. Jedes Thema führt direkt zur Anfrage.',
        primaryLabel: 'Anliegen schildern',
        primaryHref: '/kontakt',
        search: {
          label: 'Thema suchen',
          placeholder: 'Zum Beispiel „Minijob“ oder „Einspruch“',
          allLabel: 'Alle',
          emptyHeading: 'Dieses Thema steht noch nicht in der Liste.',
          emptyText: 'Schildern Sie uns Ihr Anliegen in zwei Sätzen. Wir sagen Ihnen, ob und wie wir helfen können.',
        },
        items: topics.map(([id, meta, title, icon, text, tags, details]) => ({
          id: 'lk-thema-' + id,
          meta,
          title,
          icon,
          text,
          tags,
          details,
          href: '/kontakt?thema=' + encodeURIComponent(title),
          label: 'Anfrage zu diesem Thema',
        })),
      },
      {},
      'themen',
    ),
    section(
      'lk-zahlen',
      'stats',
      'Bento mit Foto',
      {
        heading: 'Woran Sie sich halten können.',
        text: 'Beispielwerte einer fiktiven Kanzlei. Ersetzen Sie sie durch Ihre eigenen Zusagen.',
        image: { ...conversation },
        items: [
          { id: 'lk-zahl-1', title: '1', text: 'feste Ansprechperson', meta: 'für Erklärung, Buchhaltung und Lohn' },
          { id: 'lk-zahl-2', title: '2 Tage', text: 'bis zur Rückmeldung auf neue Unterlagen', meta: 'Beispielwert' },
          { id: 'lk-zahl-3', title: '4', text: 'Wege für Ihre Belege', meta: 'Upload, E-Mail, Post oder Briefkasten' },
        ],
      },
      { theme: 'light', spacing: 'compact', columns: 3 },
    ),
    section(
      'lk-gesichter',
      'face-row',
      'Gesichterreihe',
      {
        heading: 'Ihre Ansprechpersonen.',
        text: 'Alle in einem Büro: Sie wissen, wer Ihre Unterlagen bearbeitet.',
        primaryLabel: 'Team kennenlernen',
        primaryHref: '/team',
      },
      { spacing: 'compact' },
    ),
    section(
      'lk-ablauf',
      'steps',
      'Schritte',
      {
        heading: 'So beginnt die Zusammenarbeit.',
        text: 'Vom ersten Gespräch bis zur ersten Abgabe.',
        items: [
          [
            'Erstgespräch',
            'Dreißig Minuten vor Ort oder per Video. Sie schildern Ihre Lage, wir sagen, was wir übernehmen.',
          ],
          [
            'Unterlagen',
            'Sie erhalten eine Liste für Ihre Situation und laden Belege hoch oder bringen den Ordner vorbei.',
          ],
          ['Bearbeitung', 'Wir erstellen Erklärung oder Buchhaltung und fragen nur nach, wenn etwas fehlt.'],
          ['Abgabe und Bescheid', 'Sie geben frei, wir übermitteln und prüfen später den Bescheid.'],
        ].map(([title, text], index) => ({ id: 'lk-schritt-' + (index + 1), title, text })),
      },
      { theme: 'soft', columns: 4 },
    ),
    section(
      'lk-ratgeber',
      'cards',
      'Ratgeberkarten',
      {
        heading: 'Ratgeber für typische Situationen.',
        text: 'Kurze Antworten auf Fragen, mit denen viele Mandantinnen und Mandanten zu uns kommen.',
        items: advice.map(([id, title, icon, meta, text]) => ({
          id: 'lk-rat-' + id,
          title,
          icon,
          meta,
          text,
          href: '/ratgeber#' + id,
          label: 'Antwort lesen',
        })),
      },
      { columns: 3 },
    ),
    section(
      'lk-abschluss',
      'cta',
      'Abschluss',
      {
        heading: 'Termin für ein Erstgespräch wählen.',
        text: 'Schreiben Sie uns in zwei Sätzen, worum es geht. Wir melden uns mit einem Terminvorschlag, vor Ort oder per Video.',
        primaryLabel: 'Erstgespräch anfragen',
        primaryHref: '/kontakt',
        secondaryLabel: 'Anrufen',
        secondaryHref: 'tel:' + config.phone.replace(/[^+\d]/g, ''),
      },
      { theme: 'accent' },
    ),
  ];

  const team = page(
    'team',
    'Team',
    'Die Ansprechpersonen für Steuererklärung, Buchhaltung, Lohn und Organisation der fiktiven Kanzlei LINDENKONTOR.',
    [
      section(
        'lk-team-auftakt',
        'showcase-hero',
        'Team · Einstieg',
        {
          heading: 'Wer Ihre Unterlagen bearbeitet.',
          subheading: 'Team',
          text: 'Jede Mandantin und jeder Mandant hat eine feste Ansprechperson. Bei Lohn und Buchhaltung arbeiten wir zu zweit.',
          primaryLabel: 'Erstgespräch anfragen',
          primaryHref: '/kontakt',
        },
        { heroLayout: 'compact', theme: 'soft', spacing: 'compact' },
      ),
      section(
        'lk-team',
        'team',
        'Team',
        {
          heading: 'Alle unter einem Dach.',
          text: 'Die Personen sind erfunden; die Porträts sind Beispielfotos.',
          items: people.map(([id, title, meta, text, image]) => ({ id: 'lk-person-' + id, title, meta, text, image })),
        },
        { columns: 3 },
      ),
    ],
  );

  const guide = page(
    'ratgeber',
    'Ratgeber',
    'Antworten auf typische Situationen: Brief vom Finanzamt, der Start in die Selbständigkeit und das Sammeln von Belegen.',
    [
      section(
        'lk-rat-auftakt',
        'showcase-hero',
        'Ratgeber · Einstieg',
        {
          heading: 'Ratgeber.',
          subheading: 'Typische Situationen',
          text: 'Allgemeine Antworten zum Einordnen. Für Ihren Fall sprechen wir im Erstgespräch über Ihre Unterlagen.',
          primaryLabel: 'Zur Themen-Suche',
          primaryHref: '/#themen',
        },
        { heroLayout: 'compact', theme: 'soft', spacing: 'compact' },
      ),
      ...advice.map(([id, title, , meta, text, questions]) =>
        section(
          'lk-rat-' + id + '-text',
          'faq',
          title,
          {
            heading: title,
            text: text + ' ' + meta + '.',
            items: questions.map(([question, answer], index) => ({
              id: 'lk-rat-' + id + '-' + index,
              title: question,
              text: answer,
            })),
          },
          {},
          id,
        ),
      ),
      section(
        'lk-rat-abschluss',
        'cta',
        'Abschluss',
        {
          heading: 'Ihre Frage war nicht dabei?',
          text: 'Schildern Sie sie uns. Wir antworten mit einer Einschätzung und einem Terminvorschlag.',
          primaryLabel: 'Frage stellen',
          primaryHref: '/kontakt',
        },
        { theme: 'accent' },
      ),
    ],
  );

  const contact = page(
    'kontakt',
    'Kontakt',
    'Erstgespräch mit der fiktiven Kanzlei LINDENKONTOR anfragen: Anliegen schildern, Termin vor Ort oder per Video.',
    [
      section(
        'lk-kontakt-auftakt',
        'showcase-hero',
        'Kontakt · Einstieg',
        {
          heading: 'Erstgespräch anfragen.',
          subheading: 'Kontakt',
          text: 'Schildern Sie Ihr Anliegen in wenigen Sätzen. Wir melden uns mit einem Terminvorschlag und sagen, welche Unterlagen Sie mitbringen.',
        },
        { heroLayout: 'compact', theme: 'soft', spacing: 'compact' },
      ),
      section('lk-kontakt', 'contact', 'Kontakt', {
        heading: 'So erreichen Sie uns.',
        text: '',
        contactCopy: { hoursHeading: 'Erreichbarkeit', routeLabel: 'Weg zur Kanzlei' },
        form: {
          subjectLabel: 'Thema',
          messagePlaceholder:
            'Worum geht es? Zum Beispiel: Ich habe einen Bescheid erhalten und möchte wissen, ob sich ein Einspruch lohnt.',
        },
      }),
    ],
  );

  content.pages = [home, team, guide, contact, ...legal];
}
