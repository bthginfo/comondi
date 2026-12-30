type SettingArea = { id: string; title: string };
const terms: Record<string, string> = {
  general:
    "name website adresse domain sprache language firma unternehmen impressum vorschaubild teilen share sharing open graph og bild image",
  modules:
    "module funktionen einschalten ausschalten social studio flyer studio design studio drucksachen präsentationen präsentations-studio folien powerpoint planer ki assistent shop buchung termine reservierung speisekarte getränke verein vereinsverwaltung coach studio sportart zeitzone 3d scroll angebote projektfreigaben",
  app: "app installieren favicon icon symbole push benachrichtigung notification darstellung dunkel hell dark mode nachtmodus",
  contact: "kontakt contact telefon telefonnummer phone e-mail anschrift adresse zeiten hours öffnung öffnungszeiten",
  navigation: "menü menu link footer fußbereich header",
  branding: "logo brand icon bildmarke favicon",
  design:
    "markenfarbe logo design stil farben color schrift font größe typografie abstände layout liquid glass ios tiefe depth aurora atmosphäre bewegung motion",
  privacy: "cookies einwilligung consent tracking google analytics matomo statistik datenschutz privacy skript script",
  email: "email e-mail smtp versand test mail postfach",
  data: "daten speicher datenbank region aufbewahrung löschung frist anfragen sicherung backup export herunterladen wiederherstellung",
  security: "passwort password konto login sicherheit rollen team zugang zwei schritte faktor authenticator einführung",
  profile: "name unternehmen studio adresse kontakt telefon ansprechpartner website",
  site: "name website sprache language domain firma datensicherung",
  billing: "rechnung bank iban umsatzsteuer steuern billing",
  copy: "texte beschriftungen formular button",
  labels: "texte beschriftungen formular button",
  blog: "beiträge artikel journal blog übersicht",
  footer: "fußbereich footer link",
  content: "recht impressum datenschutz journal blog",
  legal: "recht impressum datenschutz",
  theme:
    "farben color schrift font größe typografie abstände layout liquid glass ios tiefe depth aurora atmosphäre bewegung motion",
  retention: "aufbewahrung löschung frist",
  backup: "sicherung wiederherstellung export import backup",
};
/** Search terms of a settings area, also used by the workspace search. */
export function settingAreaTerms(id: string): string {
  return terms[id] ?? "";
}
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("de")
    .replaceAll("ß", "ss");
}
export function findSettingAreas<T extends SettingArea>(areas: readonly T[], query: string) {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return areas;
  return areas.filter(area => {
    const text = normalize(area.title + " " + (terms[area.id] ?? ""));
    return words.every(word => text.includes(word));
  });
}

/** One field or switch of the settings; `id` is the `data-setting` it carries on its page. */
export interface SettingField {
  tab: string;
  id: string;
  label: string;
  words?: string;
}
/**
 * Everything that can be set, by its visible name. The words are what people call it who do not know the name:
 * „Telefonnummer“, „Dark Mode“, „Backup“.
 */
export const settingFields: readonly SettingField[] = [
  { tab: "general", id: "name", label: "Name der Website", words: "titel firmenname" },
  { tab: "general", id: "tagline", label: "Zusatzzeile", words: "slogan claim untertitel" },
  {
    tab: "general",
    id: "legal-name",
    label: "Vollständiger Unternehmensname",
    words: "firma rechtsform impressum anbieter",
  },
  { tab: "general", id: "site-url", label: "Öffentliche Website-Adresse", words: "domain url https www" },
  {
    tab: "general",
    id: "share-image",
    label: "Standard-Vorschaubild",
    words: "teilen whatsapp facebook linkedin og bild share image",
  },
  { tab: "general", id: "website-language", label: "Standardsprache der Website", words: "englisch deutsch english" },
  { tab: "general", id: "admin-language", label: "Standardsprache des CMS", words: "englisch deutsch english" },
  { tab: "contact", id: "phone", label: "Telefon", words: "telefonnummer rufnummer handy phone number" },
  { tab: "contact", id: "fax", label: "Fax", words: "faxnummer" },
  { tab: "contact", id: "email", label: "E-Mail", words: "e-mail-adresse mail kontaktadresse" },
  {
    tab: "contact",
    id: "address",
    label: "Straße und Hausnummer",
    words: "anschrift adresse street address",
  },
  { tab: "contact", id: "city", label: "Postleitzahl und Ort", words: "plz stadt anschrift adresse city zip" },
  {
    tab: "contact",
    id: "hours",
    label: "Öffnungszeiten",
    words: "geöffnet geschlossen uhrzeit sprechzeiten opening hours",
  },
  { tab: "navigation", id: "navigation", label: "Menüeinträge", words: "menü hauptmenü navigation link header" },
  { tab: "navigation", id: "footer", label: "Seitenende", words: "footer fußbereich fußzeile unten" },
  { tab: "navigation", id: "footer-text", label: "Beschreibung im Seitenende", words: "footer fußbereich text" },
  { tab: "navigation", id: "footer-cta", label: "Kontaktknopf im Seitenende", words: "footer fußbereich button" },
  { tab: "navigation", id: "footer-columns", label: "Linkspalten", words: "footer fußbereich spalten links" },
  { tab: "navigation", id: "footer-legal", label: "Rechtliche Links", words: "footer impressum datenschutz agb link" },
  { tab: "navigation", id: "footer-copyright", label: "Copyright-Zeile", words: "footer fußbereich copyright jahr" },
  { tab: "design", id: "design", label: "Farben, Schriften und Stil", words: "farbe logo font marke" },
  { tab: "design", id: "radius", label: "Eckenradius", words: "ecken rund grundschrift typografie" },
  {
    tab: "modules",
    id: "restaurantMenu",
    label: "Speisen & Getränke",
    words: "speisekarte gastronomie menü restaurant",
  },
  { tab: "modules", id: "reservations", label: "Reservierungen", words: "tisch gastronomie buchung" },
  { tab: "modules", id: "consultations", label: "Terminbuchung", words: "termine kalender beratung zeitfenster" },
  {
    tab: "modules",
    id: "commerce",
    label: "Shop",
    words: "verkauf produkte stripe paypal checkout abholung versand zielgruppe",
  },
  { tab: "modules", id: "scroll3d", label: "3D-Scroll-Stories", words: "3d animation scrollen" },
  { tab: "modules", id: "proposals", label: "Projektfreigaben", words: "angebot termine freigabelink anfragen" },
  { tab: "modules", id: "clubManagement", label: "Vereinsverwaltung", words: "verein mitglieder training zeitzone" },
  { tab: "modules", id: "coachStudio", label: "Coach Studio", words: "taktiktafel sportart training rugby fussball" },
  { tab: "modules", id: "socialStudio", label: "Social-Studio", words: "instagram beiträge reels posts" },
  { tab: "modules", id: "socialPublishing", label: "Post-Planer", words: "instagram planen veröffentlichen kalender" },
  { tab: "modules", id: "flyerStudio", label: "Design Studio", words: "flyer plakat drucksachen video social posts" },
  { tab: "modules", id: "presentationStudio", label: "Präsentations-Studio", words: "folien powerpoint pdf slides" },
  { tab: "modules", id: "aiAssistant", label: "KI-Assistent", words: "ki ai texte vorschläge" },
  { tab: "privacy", id: "banner", label: "Einwilligungsbanner", words: "cookie banner consent dsgvo" },
  { tab: "privacy", id: "scripts", label: "Zusätzliche Skripte", words: "javascript tag pixel chat" },
  { tab: "privacy", id: "google", label: "Google Analytics", words: "mess-id ga4 statistik tracking" },
  { tab: "privacy", id: "matomo", label: "Matomo", words: "statistik tracking" },
  { tab: "email", id: "smtp", label: "E-Mail-Versand einschalten", words: "smtp benachrichtigung" },
  { tab: "email", id: "smtp-host", label: "Postausgangsserver", words: "smtp server host port tls ssl anbieter" },
  { tab: "email", id: "smtp-user", label: "Benutzername und Passwort", words: "smtp zugangsdaten login" },
  { tab: "email", id: "smtp-from", label: "Absender und Empfänger", words: "smtp from to benachrichtigung" },
  { tab: "email", id: "smtp-test", label: "Test-E-Mail senden", words: "verbindung prüfen" },
  { tab: "app", id: "scheme", label: "Darstellung der Verwaltung", words: "dark mode nachtmodus dunkel hell" },
  { tab: "app", id: "push", label: "Mitteilungen auf diesem Gerät", words: "push benachrichtigung app installieren" },
  { tab: "app", id: "icons", label: "Öffentliche Symbole", words: "favicon icon browser tab logo" },
  { tab: "data", id: "retention", label: "Anfragen aufbewahren", words: "frist löschen dsgvo tage" },
  { tab: "data", id: "storage", label: "Speicherort", words: "datenbank region server medienspeicher" },
  { tab: "data", id: "export", label: "Inhalte sichern", words: "backup export herunterladen sicherung" },
  { tab: "security", id: "password", label: "Passwort ändern", words: "kennwort password" },
  {
    tab: "security",
    id: "second-factor",
    label: "Anmeldung in zwei Schritten",
    words: "authenticator zwei faktor 2fa code",
  },
];

/**
 * Fields whose name or words fit, the ones whose name starts with the search first. `translate` turns the labels into
 * the language of the workspace; the words work in both.
 */
export function findSettingFields(
  query: string,
  tabs: readonly string[],
  translate: (label: string) => string = label => label,
): (SettingField & { title: string })[] {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return settingFields
    .filter(field => tabs.includes(field.tab))
    .map((field, order) => {
      const title = translate(field.label);
      const name = normalize(title);
      const all = `${name} ${normalize(field.label)} ${normalize(field.words ?? "")}`;
      const rank = !words.every(word => all.includes(word))
        ? 0
        : name.startsWith(words[0])
          ? 3
          : words.every(word => name.includes(word))
            ? 2
            : 1;
      return { ...field, title, rank, order };
    })
    .filter(field => field.rank > 0)
    .sort((a, b) => b.rank - a.rank || a.order - b.order)
    .map(({ rank: _rank, order: _order, ...field }) => field);
}
