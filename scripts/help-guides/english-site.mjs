// The website a new project starts with, in English: the pictures of the English guides show English pages in an English
// CMS. Only texts that still read exactly like the starter are replaced; a website with its own contents stays as it is.
import { readFileSync } from 'node:fs';

const texts = {
  'Ihr Angebot. Ihre Handschrift.': 'Your offer. Your signature.',
  'Musterstudio · Platzhalter': 'Musterstudio · Placeholder',
  Leistungen: 'Services',
  'Über uns': 'About us',
  Projekte: 'Projects',
  Kontakt: 'Contact',
  Impressum: 'Legal notice',
  Datenschutz: 'Privacy',
  Startseite: 'Home',
  Team: 'Team',
  Ablauf: 'Process',
  Termine: 'Appointments',
  'Nach Vereinbarung': 'By arrangement',
  'Neutrale Website-Vorlage. Alle Anbieterangaben vor dem Start ersetzen.':
    'Neutral website template. Replace all company details before the launch.',
  'Ihre Cookie-Einstellungen': 'Your cookie settings',
  'Sie entscheiden, ob externe Medien und optionale Statistikdienste geladen werden dürfen.':
    'You decide whether external media and optional statistics services may load.',
  'Wissen und Einblicke.': 'Knowledge and insights.',
  'Beiträge Ihres Unternehmens.': 'Posts from your company.',
  Wissen: 'Journal',
  'Kontakt aufnehmen': 'Get in touch',
  'Kontakt aufnehmen.': 'Get in touch.',
  'Besuchen Sie uns': 'Visit us',
  'Wir sind erreichbar': 'How to reach us',
  Entdecken: 'Explore',
  'Raum für\nIhr Unternehmen.': 'Room for\nyour business.',
  'Dieser Starter zeigt den Aufbau einer individuellen Website. Texte, Bilder und Gestaltung werden für Ihr Projekt neu entwickelt.':
    'This starter shows how an individual website is built. Texts, pictures and design are made anew for your project.',
  'Musterstudio · Website-Vorlage': 'Musterstudio · Website template',
  'Leistungen entdecken': 'See our services',
  'Ein klarer Auftritt.\nEine eigene Handschrift.': 'A clear appearance.\nA signature of its own.',
  'Ersetzen Sie diesen Text durch eine belegbare Aussage über Ihren Betrieb. Die Oberfläche zeigt bewusst neutrale Platzhalter und keine erfundenen Kundenreferenzen.':
    'Replace this text with a statement about your business that you can prove. The pages show neutral placeholders on purpose and no invented references.',
  'Was Sie anbieten.': 'What you offer.',
  'Beispielhafte Leistungsbereiche. Namen, Reihenfolge und Umfang ändern Sie im CMS.':
    'Sample services. You change names, order and number in the CMS.',
  'Leistung eins': 'Service one',
  'Leistung zwei': 'Service two',
  'Leistung drei': 'Service three',
  'Beschreiben Sie hier das konkrete Angebot und für wen es gedacht ist.':
    'Describe the offer here and whom it is meant for.',
  'Erklären Sie den Nutzen mit nachvollziehbaren Informationen aus Ihrem Betrieb.':
    'Explain the benefit with facts from your business.',
  'Nennen Sie den nächsten sinnvollen Schritt für Interessierte.': 'Name the next step for people who are interested.',
  'Mehr erfahren': 'Find out more',
  'Die Menschen\nhinter dem Angebot.': 'The people\nbehind the offer.',
  'Hier entsteht Ihre Geschichte: Was Sie tun, was Ihre Arbeitsweise ausmacht und warum Menschen mit Ihnen arbeiten. Verwenden Sie eigene Inhalte und freigegebene Bilder.':
    'This is the place for your story: what you do, how you work and why people work with you. Use your own words and pictures you may publish.',
  'So beginnt die Zusammenarbeit.': 'How working together begins.',
  'Ein verständlicher Ablauf hilft Besucherinnen und Besuchern bei der Orientierung.':
    'A clear process helps visitors find their way.',
  Kennenlernen: 'Getting to know each other',
  'Wir klären gemeinsam, worum es geht und welches Ergebnis Sie suchen.':
    'Together we settle what it is about and which result you are looking for.',
  'Vorgehen abstimmen': 'Agreeing on the approach',
  'Hier stehen später der tatsächliche Ablauf und die vereinbarten Leistungen.':
    'Later, the actual process and the agreed services stand here.',
  'Gemeinsam umsetzen': 'Carrying it out together',
  'Beschreiben Sie die Zusammenarbeit mit klaren Zuständigkeiten und nächsten Schritten.':
    'Describe the cooperation with clear responsibilities and next steps.',
  'Noch eine Frage?': 'Any questions left?',
  'Wie nehmen Interessierte Kontakt auf?': 'How do people get in touch?',
  'Das Kontaktformular speichert Nachrichten im geschützten Anfragepostfach. E-Mail-Benachrichtigungen lassen sich zusätzlich einrichten.':
    'The contact form keeps messages in the protected inbox. Email notifications can be set up as well.',
  'Wer kann Inhalte aktualisieren?': 'Who can update the contents?',
  'Berechtigte Personen können Texte, Bilder, Abschnitte und Seiten selbst im CMS bearbeiten und gezielt veröffentlichen.':
    'Authorised people edit texts, pictures, sections and pages themselves in the CMS and publish them when they are ready.',
  'Lassen Sie uns sprechen.': 'Let us talk.',
  'Ersetzen Sie die Beispieldaten vor dem Start durch Ihre tatsächlichen Kontaktmöglichkeiten.':
    'Replace the sample details with your actual contact options before the launch.',
  'Leistungen, die\nzu Ihrem Vorhaben passen.': 'Services that\nfit your plans.',
  'Hier erklären Sie Ihr Angebot mit konkreten, überprüfbaren Aussagen.':
    'Explain your offer here with concrete statements that can be checked.',
  'Unsere Angebote.': 'Our offers.',
  'Platzhalter für Ihre tatsächlichen Leistungen.': 'Placeholders for your actual services.',
  'Was haben Sie vor?': 'What are you planning?',
  'Vorhaben besprechen': 'Discuss your plans',
  'Ein eigener Blick.\nEin gemeinsames Ziel.': 'A view of our own.\nA goal we share.',
  'Dieser Bereich erzählt später von Ihrem Unternehmen.': 'Later, this part tells about your company.',
  'Ihre Geschichte.': 'Your story.',
  'Ergänzen Sie hier die tatsächliche Geschichte Ihres Betriebs, Ihre Werte und Ihre Arbeitsweise. Verwenden Sie belegbare Angaben.':
    'Add the actual history of your business, your values and the way you work. Use facts you can prove.',
  'Ihre Ansprechpersonen.': 'Your contacts.',
  'Ihre Ansprechperson': 'Your contact',
  'Hier stellen Sie einen echten Menschen und seine Aufgabe vor.': 'Introduce a real person and their role here.',
  'Rolle im Unternehmen': 'Role in the company',
  'Persönlich für\nSie erreichbar.': 'Here for you\nin person.',
  'Hier stellen Sie Ihr tatsächliches Team vor.': 'Introduce your actual team here.',
  'Lernen wir uns kennen.': 'Let us get to know each other.',
  'Arbeiten, die\nfür sich sprechen.': 'Work that\nspeaks for itself.',
  'Diese Platzhalter werden durch freigegebene Projekte mit echten Informationen ersetzt.':
    'These placeholders give way to projects you may show, with real information.',
  'Ihre Arbeiten im Detail.': 'Your work in detail.',
  'Die Motive sind neutrale Vorlagenbilder und zeigen keine Kundenprojekte.':
    'The pictures are neutral templates and do not show client projects.',
  'Vom ersten Gespräch\nzum gemeinsamen Ergebnis.': 'From the first talk\nto a shared result.',
  'Beschreiben Sie einen realistischen Ablauf für Ihr Angebot.': 'Describe a realistic process for your offer.',
  'Schritt für Schritt.': 'Step by step.',
  'Erzählen Sie uns\nvon Ihrem Vorhaben.': 'Tell us about\nyour plans.',
  'Die folgenden Angaben sind Platzhalter und müssen vor dem Start ersetzt werden.':
    'The following details are placeholders and have to be replaced before the launch.',
  'Ihre Nachricht wird im geschützten Anfragepostfach gespeichert. Der E-Mail-Versand ist erst nach einer bewussten Einrichtung aktiv.':
    'Your message is kept in the protected inbox. Email delivery starts only once it has been set up.',
  'Impressum · Platzhalter': 'Legal notice · Placeholder',
  'Datenschutz · Platzhalter': 'Privacy · Placeholder',
  // Descriptions and names of the pictures
  'Stadtmodell mit Türmen und einem farbigen Haus': 'City model with towers and one coloured house',
  'Nahaufnahme: Stadtmodell mit Türmen und einem farbigen Haus':
    'Close-up: city model with towers and one coloured house',
  'Stadtmodell mit Höfen und einem farbigen Haus': 'City model with courtyards and one coloured house',
  'Wandrelief aus ringförmigen Lamellen, ein Ring davon farbig': 'Wall relief of ring-shaped slats, one ring coloured',
  'In einen Reif gespannte Fäden mit runder Öffnung, ein Bündel farbig':
    'Threads stretched in a hoop with a round opening, one bundle coloured',
  'Geschichtete Papierbögen mit runden Ausschnitten, ein Bogen farbig':
    'Layered sheets of paper with round cut-outs, one sheet coloured',
  'Farbige Glasscheibe und klarer Glaswürfel auf liniertem Papier im Fensterlicht':
    'Coloured glass disc and clear glass cube on ruled paper in window light',
  'Farbiger Glaswürfel und klare Glasscheibe auf liniertem Papier im Fensterlicht':
    'Coloured glass cube and clear glass disc on ruled paper in window light',
  'Geländemodell aus geschichteter Pappe mit einem Tal zwischen zwei Hügeln, eine Höhenstufe farbig':
    'Landscape model of layered cardboard with a valley between two hills, one level coloured',
  'Gespannte Fäden, die sich zu einer taillierten Form drehen, ein Bündel farbig':
    'Stretched threads that turn into a waisted shape, one bundle coloured',
  'Geharkter Sand mit Ringen um zwei Steine, eine Furche farbig':
    'Raked sand with rings around two stones, one furrow coloured',
  'Porträtplatzhalter; durch ein freigegebenes Foto der Person ersetzen':
    'Portrait placeholder; replace it with a photo of the person you may publish',
  'Motiv auf der Hauptfarbe 1': 'Motif on the main colour 1',
  'Motiv auf der Hauptfarbe 2': 'Motif on the main colour 2',
  'Motiv auf der Hauptfarbe 3': 'Motif on the main colour 3',
  'Motiv, Querformat': 'Motif, landscape format',
  'Motiv, Hochformat': 'Motif, portrait format',
  'Motiv, Nahaufnahme': 'Motif, close-up',
  'Zweites Motiv': 'Second motif',
  'Vorschaubild für geteilte Links': 'Preview picture for shared links',
  Porträtplatzhalter: 'Portrait placeholder',
  'Motiv als Bühne': 'Motif as a stage',
  'Motiv Relief': 'Motif relief',
  'Motiv Papier': 'Motif paper',
  'Motiv Glas': 'Motif glass',
  'Motiv Faden': 'Motif thread',
  'Motiv Sand': 'Motif sand',
  'Motiv Gelände': 'Motif landscape',
  'Motiv Häuser': 'Motif houses',
};

/** The two legal placeholders are long; the pictures only show how they begin. */
const legal = 'DIESE SEITE IST NICHT VERÖFFENTLICHUNGSFERTIG.';
const legalEnglish =
  'THIS PAGE IS NOT READY TO BE PUBLISHED.\n\nReplace this placeholder with the complete and correct details of the company.';

function translated(value) {
  const plain = value.replace(/\u00a0/g, ' ');
  if (Object.hasOwn(texts, plain)) return texts[plain];
  return plain.startsWith(legal) ? legalEnglish : value;
}

const english = value =>
  typeof value === 'string'
    ? translated(value)
    : Array.isArray(value)
      ? value.map(english)
      : value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, english(entry)]))
        : value;

/** Gives the starter website of the throw-away copy (sandbox.mjs) the language of the pictures: pages, menus, library. */
export function websiteLanguage(store, language) {
  if (!Object.hasOwn(texts, store.state.published.config.tagline)) return;
  for (const side of ['draft', 'published']) {
    if (language === 'en') store.state[side] = english(store.state[side]);
    const { config } = store.state[side];
    config.defaultWebsiteLanguage = language;
    const { tagline, navigation, footerText, openingHours, footer } = config;
    if (language === 'en') config.locales = { en: { tagline, navigation, footerText, openingHours, footer } };
  }
  if (language !== 'en') return;
  const kept = Object.keys(store.records).filter(key => key.startsWith('media:'));
  for (const key of kept) store.records[key] = english(store.records[key]);
  if (kept.length) return;
  const seed = JSON.parse(readFileSync(new URL('../../src/data/media.json', import.meta.url), 'utf8'));
  for (const asset of seed) store.records[`media:${asset.id}`] = english(asset);
}
