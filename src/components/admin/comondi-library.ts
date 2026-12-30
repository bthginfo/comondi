import type { ComondiSectionType } from "@/lib/comondi-sections";
import type { ContentItem, SectionContent } from "@/lib/types";

/**
 * co:mondi's own sections in the library of the CMS: what they are called there, what they are good for, and the
 * sentences a new one comes with. The library, "Neue Seite" and the check before publishing treat them like every
 * other section (editor/library-model.ts, section-samples.ts).
 */
export const COMONDI_GROUP = "co:mondi";

type Words = { name: string; use: string; find: string; ratio: number };
const entry = (name: string, use: string, find: string, ratio: number): Words => ({ name, use, find, ratio });

export const comondiWords: Record<ComondiSectionType, Words> = {
  "comondi-hero": entry(
    "Planeten-Auftakt",
    "Der große Einstieg der Startseite mit den Planeten und zwei Schaltflächen.",
    "start kopf hero anfang planeten willkommen",
    1.4,
  ),
  "comondi-planet-hero": entry(
    "Planeten-Einstieg",
    "Einstieg einer Leistungsseite mit eigenem Planeten, der die Seite einfärbt.",
    "start kopf hero leistung planet",
    1.6,
  ),
  "comondi-inner": entry(
    "Unterseiten-Auftakt",
    "Überschrift und ein Satz, für ruhige Seiten ohne Planeten.",
    "start kopf titel überschrift unterseite",
    2.6,
  ),
  "comondi-worlds": entry(
    "Leistungswelten",
    "Vier Welten zum Durchklicken, jede mit Text, Stichpunkten und Link.",
    "leistungen angebot welten planeten",
    1.5,
  ),
  "comondi-map": entry(
    "Landkarte der Welten",
    "Alle Leistungen auf einen Blick, jede Welt mit ihren Teilleistungen.",
    "leistungen angebot übersicht karte welten",
    1,
  ),
  "comondi-service-work": entry(
    "Leistungsbild",
    "Was Sie konkret tun, als Strukturplan, Kreislauf, Brücke oder Phasen.",
    "leistungen bausteine diagramm strukturplan kreislauf",
    1.2,
  ),
  "comondi-pairs": entry(
    "Kombinationen",
    "Zwei Welten, die sich bei einer Frage verbinden.",
    "verbindung kombination leistungen vergleich",
    1.5,
  ),
  "comondi-formats": entry(
    "Formen der Begleitung",
    "Workshop, Coaching, Mitarbeit: als Umlaufbahnen um das Team.",
    "begleitung workshop coaching rolle angebot",
    1.4,
  ),
  "comondi-questions": entry(
    "Ausgangslage und Einstieg",
    "Fragen zum Markieren. Die Auswahl kommt mit in die Anfrage.",
    "fragen ausgangslage auswahl anfrage",
    1.5,
  ),
  "comondi-process": entry(
    "Road2Goat zum Durchklicken",
    "Der gemeinsame Weg in Schritten, einer nach dem anderen.",
    "ablauf schritte prozess weg road2goat",
    1.5,
  ),
  "comondi-route": entry(
    "Road2Goat als Route",
    "Der ganze Weg untereinander, mit Stichpunkten je Etappe.",
    "ablauf schritte prozess weg etappen road2goat",
    0.7,
  ),
  "comondi-after": entry(
    "Nach dem Absenden",
    "Was nach einer Anfrage passiert, Schritt für Schritt.",
    "ablauf kontakt anfrage danach",
    2,
  ),
  "comondi-intro": entry(
    "Einordnung",
    "Worum es geht, mit drei Grundsätzen daneben.",
    "einleitung über uns grundsätze prinzipien",
    1.6,
  ),
  "comondi-proof": entry(
    "Kompetenzen als Zeile",
    "Methoden und Nachweise in einer ruhigen Zeile.",
    "kompetenzen qualifikation zertifikate methoden nachweis",
    8,
  ),
  "comondi-constellation": entry(
    "Kompetenz-Sternbild",
    "Kompetenzen als Sterne, die eine Linie verbindet.",
    "kompetenzen qualifikation methoden sterne",
    1.6,
  ),
  "comondi-culture": entry(
    "Haltung mit Beispielen",
    "Wie Sie zusammenarbeiten, in drei Gedanken zum Aufklappen.",
    "haltung werte kultur zusammenarbeit",
    1.6,
  ),
  "comondi-values": entry("Leitworte", "Wenige Worte groß, daneben, was sie bedeuten.", "haltung werte leitbild", 1.5),
  "comondi-terms": entry(
    "Erwartungen und Tempo",
    "Was beide Seiten einbringen, darunter das gemeinsame Tempo.",
    "erwartungen zusammenarbeit tempo vergleich",
    1.2,
  ),
  "comondi-team": entry(
    "Ansprechpersonen",
    "Porträts mit Telefon und E-Mail, kurz gehalten.",
    "team menschen kontakt personen",
    1.6,
  ),
  "comondi-portraits": entry(
    "Porträts",
    "Die Menschen hinter co:mondi, groß und mit Kurzporträt.",
    "team menschen über uns personen",
    1.2,
  ),
  "comondi-places": entry("Standorte", "Orte auf einer gezeichneten Karte.", "standort anfahrt karte ort adresse", 1.6),
  "comondi-faq": entry("Häufige Fragen", "Antworten zum Aufklappen.", "faq fragen antworten hilfe", 1.7),
  "comondi-magazine": entry(
    "Magazin",
    "Alle Beiträge mit einem Leitbeitrag und Filter nach Thema.",
    "beiträge artikel perspektiven aktuelles blog",
    1.2,
  ),
  "comondi-articles": entry(
    "Perspektiven",
    "Ausgewählte Beiträge mit Link.",
    "beiträge artikel perspektiven aktuelles blog",
    1.6,
  ),
  "comondi-related": entry("Weiterlesen", "Ein bis drei passende Beiträge.", "beiträge artikel verweis", 2),
  "comondi-article": entry(
    "Beitrag",
    "Leselayout mit Inhaltsverzeichnis und Lesefortschritt.",
    "beitrag artikel text lesen",
    1,
  ),
  "comondi-legal": entry(
    "Rechtliches",
    "Gegliederte Texte für Impressum und Datenschutz.",
    "impressum datenschutz text recht",
    1.5,
  ),
  "comondi-contact": entry(
    "Kontaktformular",
    "Formular und Ansprechpersonen nebeneinander.",
    "kontakt formular anfrage nachricht telefon mail",
    1.2,
  ),
  "comondi-cta": entry(
    "Kontaktaufruf",
    "Eine Einladung auf einer Glasfläche mit einer Schaltfläche.",
    "kontaktaufruf button knopf cta anfrage",
    2.2,
  ),
  "comondi-next": entry(
    "Nächster Schritt",
    "Abschluss einer Seite mit Einladung und Ansprechpersonen.",
    "kontaktaufruf cta abschluss kontakt anfrage",
    1.9,
  ),
};

type SampleItem = Omit<Partial<ContentItem>, "id">;
type Sample = Partial<Omit<SectionContent, "items" | "images">> & { items?: SampleItem[] };

const talk = { primaryLabel: "Lass uns sprechen", primaryHref: "/kontakt" };
const person: SampleItem = {
  title: "Vorname Nachname",
  label: "Rolle im Team",
  text: "Wofür man sich an diese Person wendet.",
};
const post: SampleItem = {
  title: "Titel des Beitrags",
  text: "Zwei Sätze, die Lust aufs Lesen machen.",
  meta: "Thema",
  label: "Beitrag lesen",
  href: "/aktuelles",
};

/** Words of the samples that are just as good as real texts: co:mondi's own pages use them too. */
export const comondiOrdinaryWords = [
  "Leistungen",
  "Projekte & Prozesse",
  "Agile Transformation",
  "Hybride Zusammenarbeit",
  "KI im Arbeitsalltag",
  "Bewährte Welt",
  "Moderne Welt",
  "Verbindung",
  "Nächste Welt",
  "Was wir konkret tun",
  "Euer Vorhaben",
  "Kombinationen",
  "Formen der Begleitung",
  "Euer Team",
  "Workshop",
  "Coaching",
  "Mitarbeit",
  "Impuls",
  "Reflexion",
  "Umsetzung",
  "Ausgangslage",
  "So steigen wir ein",
  "So arbeiten wir",
  "Zusammenarbeit",
  "Start: eure erste Frage",
  "Nach dem Absenden",
  "Gesendet",
  "Persönlich",
  "Gemeinsam",
  "Worum es geht",
  "Kompetenzen",
  "Unsere Haltung",
  "Haltung",
  "Was ihr erwarten könnt",
  "Unser Tempo",
  "Von uns",
  "Von euch",
  "Menschen",
  "Über uns",
  "Standorte",
  "Standort",
  "München",
  "Stuttgart",
  "Fragen",
  "Wie beginnt eine Zusammenarbeit?",
  "Perspektiven",
  "Themen",
  "Thema",
  "Aus unseren Perspektiven",
  "Kontakt",
  "Lieber direkt? Eure Ansprechpersonen",
  "Der nächste Schritt",
  "Nächster Schritt",
];

/** Texts for visitors address them with "ihr"; here they say what belongs in their place. */
export const comondiSamples: Record<ComondiSectionType, Sample> = {
  "comondi-hero": {
    subheading: "Wer ihr seid, in drei Worten",
    heading: "Eine Aussage,\ndie hängen bleibt.",
    text: "Zwei Sätze: was ihr macht und wem es hilft.",
    ...talk,
    secondaryLabel: "Leistungen entdecken",
    secondaryHref: "/leistungen",
    caption: "Ort oder Region",
    image: { src: "/comondi/planet-poster.webp", alt: "Ringplanet mit Jupiter und Mond", position: "50% 50%" },
  },
  "comondi-planet-hero": {
    subheading: "Welt · Thema",
    heading: "Was sich mit\neurer Hilfe ändert.",
    text: "Zwei Sätze zu dieser Leistung: worum es geht und was am Ende anders ist.",
    ...talk,
    secondaryLabel: "So arbeiten wir",
    secondaryHref: "/zusammenarbeit",
  },
  "comondi-inner": {
    subheading: "Bereich",
    heading: "Worum es auf dieser Seite geht.",
    text: "Ein Satz, der einordnet, was hier steht.",
  },
  "comondi-worlds": {
    subheading: "Leistungen",
    heading: "Wobei wir\nunterstützen.",
    text: "Ein Satz, der bei der Auswahl hilft.",
    items: ["Erste Welt", "Zweite Welt", "Dritte Welt", "Vierte Welt"].map((title, index) => ({
      title,
      meta: ["Bewährte Welt", "Moderne Welt", "Verbindung", "Nächste Welt"][index],
      label: "Der Nutzen in einem Satz.",
      text: "Was ihr hier tut und für wen es passt, in zwei Sätzen.",
      details: ["Erste Teilleistung", "Zweite Teilleistung"],
      href: "/leistungen",
    })),
  },
  "comondi-map": {
    subheading: "Leistungen",
    heading: "Alle Leistungen\nim Überblick.",
    text: "Ein Satz, der die Welten verbindet.",
    caption: "Was alles verbindet",
    ...talk,
    items: ["Erste Welt", "Zweite Welt", "Dritte Welt", "Vierte Welt"].map((title, index) => ({
      title,
      meta: ["Bewährte Welt", "Moderne Welt", "Verbindung", "Nächste Welt"][index],
      text: "Wann diese Welt passt, in einem Satz.",
      details: ["Erste Teilleistung", "Zweite Teilleistung", "Dritte Teilleistung"],
      label: "Mehr zu dieser Welt",
      href: "/leistungen",
    })),
  },
  "comondi-service-work": {
    subheading: "Was wir konkret tun",
    heading: "Unsere Bausteine für dieses Thema.",
    text: "Ein Satz, wie die Bausteine zusammengehören.",
    attribution: "Euer Vorhaben",
    items: ["Erster Baustein", "Zweiter Baustein", "Dritter Baustein", "Vierter Baustein"].map(title => ({
      title,
      text: "Was ihr hier tut, in ein, zwei Sätzen.",
      details: ["Erste Tätigkeit", "Zweite Tätigkeit"],
    })),
  },
  "comondi-pairs": {
    subheading: "Kombinationen",
    heading: "Wenn zwei Themen zusammenkommen.",
    text: "Ein Satz, warum das oft so ist.",
    items: [
      {
        title: "Welche Frage berührt zwei Welten?",
        text: "Wie ihr beide verbindet, in zwei Sätzen.",
        details: ["Projekte & Prozesse", "Agile Transformation"],
      },
      {
        title: "Welche Frage kommt außerdem oft vor?",
        text: "Wie ihr beide verbindet, in zwei Sätzen.",
        details: ["KI im Arbeitsalltag", "Hybride Zusammenarbeit"],
      },
    ],
  },
  "comondi-formats": {
    subheading: "Formen der Begleitung",
    heading: "Welche Rolle ihr übernehmt.",
    text: "Ein Satz, wovon das abhängt.",
    attribution: "Euer Team",
    items: [
      { title: "Workshop", meta: "Impuls", text: "Wann diese Form passt und was dabei entsteht." },
      { title: "Coaching", meta: "Reflexion", text: "Wann diese Form passt und was dabei entsteht." },
      { title: "Mitarbeit", meta: "Umsetzung", text: "Wann diese Form passt und was dabei entsteht." },
    ],
  },
  "comondi-questions": {
    subheading: "Ausgangslage",
    heading: "Welche Fragen beschäftigen euch?",
    text: "Mit solchen Fragen beginnt oft ein Gespräch.",
    attribution: "So steigen wir ein",
    quote: "Zwei Sätze zum ersten Schritt: was ihr euch anseht und was danach klar ist.",
    caption: "Markiert, was auf euch zutrifft. Eure Auswahl kommt mit in die Anfrage.",
    primaryLabel: "Mit dieser Auswahl anfragen",
    primaryHref: "/kontakt",
    items: [
      { title: "Welche Frage hören wir am häufigsten?" },
      { title: "Was hält ein Vorhaben oft auf?" },
      { title: "Woran merkt man, dass etwas fehlt?" },
    ],
  },
  "comondi-process": {
    subheading: "So arbeiten wir",
    heading: "Von der ersten Frage\nbis zum Ergebnis.",
    text: "Ein Satz über den gemeinsamen Weg.",
    items: ["Erster Schritt", "Zweiter Schritt", "Dritter Schritt", "Vierter Schritt"].map(title => ({
      title,
      label: "Der Leitsatz dazu.",
      text: "Was in diesem Schritt passiert, in zwei Sätzen.",
    })),
  },
  "comondi-route": {
    subheading: "Zusammenarbeit",
    heading: "Unser Weg\nmit euch.",
    text: "Zwei Sätze, die den Weg beschreiben.",
    ...talk,
    attribution: "Start: eure erste Frage",
    caption: "Ziel: was am Ende steht",
    items: ["Erste Etappe", "Zweite Etappe", "Dritte Etappe"].map(title => ({
      title,
      label: "Der Leitsatz dazu.",
      text: "Was auf dieser Etappe passiert.",
      details: ["Erster Stichpunkt", "Zweiter Stichpunkt"],
    })),
  },
  "comondi-after": {
    subheading: "Nach dem Absenden",
    heading: "Was nach eurer Nachricht passiert.",
    items: [
      { title: "Erster Schritt", meta: "Gesendet", text: "Was sofort geschieht." },
      { title: "Zweiter Schritt", meta: "Persönlich", text: "Wer sich meldet und auf welchem Weg." },
      { title: "Dritter Schritt", meta: "Gemeinsam", text: "Was ihr zusammen klärt." },
    ],
  },
  "comondi-intro": {
    subheading: "Worum es geht",
    heading: "Ein Gedanke,\nder alles verbindet.",
    text: "Zwei, drei Sätze dazu, warum es euch gibt und was ihr anders macht.",
    items: ["Erster Grundsatz", "Zweiter Grundsatz", "Dritter Grundsatz"].map(title => ({
      title,
      text: "Was er im Alltag bedeutet, in ein, zwei Sätzen.",
    })),
  },
  "comondi-proof": {
    heading: "Was wir mitbringen",
    items: ["Methode", "Zertifikat", "Erfahrung", "Fachgebiet"].map(title => ({ title })),
  },
  "comondi-constellation": {
    subheading: "Kompetenzen",
    heading: "Was wir in eure Welt mitbringen.",
    text: "Ein Satz, wie diese Kompetenzen zusammenwirken.",
    items: ["Erste Kompetenz", "Zweite Kompetenz", "Dritte Kompetenz", "Vierte Kompetenz"].map(title => ({
      title,
      meta: "Zuordnung",
    })),
  },
  "comondi-culture": {
    subheading: "Unsere Haltung",
    heading: "Wie wir\nmiteinander arbeiten.",
    text: "Zwei Sätze zu dem, was euch bei der Arbeit wichtig ist.",
    items: ["Erster Gedanke", "Zweiter Gedanke", "Dritter Gedanke"].map(title => ({
      title,
      text: "Woran man ihn im Alltag erkennt.",
    })),
  },
  "comondi-values": {
    subheading: "Haltung",
    heading: "Was uns leitet.",
    text: "Ein Satz, der die Leitworte verbindet.",
    items: ["Erstes Wort.", "Zweites Wort.", "Drittes Wort."].map(title => ({
      title,
      meta: "Kurzbezeichnung",
      text: "Was dieses Wort für die Zusammenarbeit heißt.",
    })),
  },
  "comondi-terms": {
    subheading: "Was ihr erwarten könnt",
    heading: "Was beide Seiten einbringen.",
    text: "Ein Satz, warum das hilft.",
    attribution: "Unser Tempo",
    quote: "Euer Tempo in einem Satz.",
    caption: "Wovon es abhängt.",
    items: [
      { title: "Erste Zusage", meta: "Von uns", text: "Was ihr dafür tut." },
      { title: "Zweite Zusage", meta: "Von uns", text: "Was ihr dafür tut." },
      { title: "Erste Bitte", meta: "Von euch", text: "Was dafür nötig ist." },
      { title: "Zweite Bitte", meta: "Von euch", text: "Was dafür nötig ist." },
    ],
  },
  "comondi-team": {
    subheading: "Menschen",
    heading: "Eure\nAnsprechpersonen.",
    text: "Ein Satz, der zum Gespräch einlädt.",
    items: [person, person],
  },
  "comondi-portraits": {
    subheading: "Über uns",
    heading: "Die Menschen\ndahinter.",
    text: "Zwei Sätze, wer ihr seid und was euch verbindet.",
    ...talk,
    items: [person, person],
  },
  "comondi-places": {
    subheading: "Standorte",
    heading: "Wo ihr uns findet.",
    text: "Ein Satz, wo ihr arbeitet.",
    items: [
      { title: "München", meta: "Standort", text: "Straße und Hausnummer\nPLZ Ort" },
      { title: "Stuttgart", meta: "Standort", text: "Straße und Hausnummer\nPLZ Ort" },
    ],
  },
  "comondi-faq": {
    subheading: "Fragen",
    heading: "Gut zu wissen,\nbevor es losgeht.",
    items: [
      { title: "Was wird am häufigsten gefragt?", text: "Die Antwort, die ihr auch am Telefon geben würdet." },
      { title: "Wie beginnt eine Zusammenarbeit?", text: "Der erste Schritt, in zwei Sätzen." },
      { title: "Was kostet es?", text: "Ein ehrlicher Rahmen oder der Weg zu einem Angebot." },
    ],
  },
  "comondi-magazine": {
    subheading: "Perspektiven",
    heading: "Neues aus\nunserer Arbeit.",
    text: "Ein Satz, worum es in den Beiträgen geht.",
    attribution: "Themen",
    caption: "Alle",
    items: [
      { ...post, tags: ["Format"] },
      { ...post, title: "Zweiter Beitrag", meta: "Anderes Thema" },
      { ...post, title: "Dritter Beitrag" },
    ],
  },
  "comondi-articles": {
    subheading: "Perspektiven",
    heading: "Zum Weiterlesen.",
    text: "Ein Satz, worum es in den Beiträgen geht.",
    items: [post, { ...post, title: "Zweiter Beitrag" }],
  },
  "comondi-related": {
    subheading: "Aus unseren Perspektiven",
    heading: "Passend dazu.",
    text: "Ein Satz, warum dieser Beitrag hierher gehört.",
    items: [post],
  },
  "comondi-article": {
    subheading: "Thema",
    heading: "Titel des Beitrags.",
    text: "Zwei Sätze, die sagen, worum es geht.",
    quote: "Auf einen Blick\nFormat: Art des Beitrags\nThema: worum es geht",
    items: [
      { title: "Erstes Kapitel", text: "Hier beginnt der Text. Kurze Absätze lesen sich am leichtesten." },
      { title: "Zweites Kapitel", text: "Hier geht es weiter." },
    ],
  },
  "comondi-legal": {
    heading: "Erster Abschnitt",
    text: "Hier steht der geprüfte Text.",
    items: [{ title: "Zweiter Abschnitt", text: "Hier steht der geprüfte Text." }],
  },
  "comondi-contact": {
    subheading: "Kontakt",
    heading: "Lasst uns sprechen.",
    text: "Ein Satz, der die erste Nachricht leicht macht.",
    attribution: "Lieber direkt? Eure Ansprechpersonen",
    items: [person],
  },
  "comondi-cta": {
    subheading: "Der nächste Schritt",
    heading: "Womit wollt ihr\nanfangen?",
    text: "Ein Satz, was nach dem Klick passiert.",
    ...talk,
  },
  "comondi-next": {
    subheading: "Nächster Schritt",
    heading: "Was beschäftigt euch gerade?",
    text: "Ein Satz, was ihr gemeinsam klärt.",
    ...talk,
    items: [person],
  },
};
