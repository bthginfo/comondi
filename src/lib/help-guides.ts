// Visual step-by-step guides of the Help page: the texts live here, the screenshots and the position of each highlight
// come from src/data/help-guides.json, written by scripts/help-guides/capture.mjs (see docs/help-guides.md).
// Only everyday work is covered here. Technical settings (e-mail delivery, security, team and access, design, backups)
// keep their short text guides on the Help page, visible to the people who may open those areas.
// English texts: src/lib/admin-i18n/help-guides.en.ts (keyed by the German text, like every admin text).
import type { AdminView } from "@/components/admin/admin-app";
import type { TourStepId } from "@/components/admin/guided-tour";

export type HelpGuideStep = {
  /** Stable key shared with the capture recipe and the manifest. */
  id: string;
  title: string;
  /** One or two sentences in plain language. */
  text: string;
  /** Describes the screenshot for people who cannot see it. */
  alt: string;
};

export type HelpGuide = {
  id: string;
  title: string;
  /** One line for the card. */
  summary: string;
  /** Rough reading and doing time. */
  minutes: number;
  /** Everyday search words besides title and step texts. */
  terms: string;
  /** The area the guide works in; the guide is hidden when the person may not open it. */
  view: AdminView;
  /** The steps need the right to publish (the owner of the CMS). */
  publish?: true;
  /** "Im CMS zeigen": the area to open and, where it fits, the step of the live tour to start there. */
  target: { view: AdminView; tour?: TourStepId };
  /** Step whose screenshot is the picture on the card (default: the first). */
  cover?: string;
  steps: HelpGuideStep[];
};

export const helpGuides: HelpGuide[] = [
  {
    id: "erste-schritte",
    title: "Erste Schritte in der Verwaltung",
    summary: "Übersicht, Seiten, Navigation, Schnell finden und Hilfe kennenlernen.",
    minutes: 2,
    terms:
      "start anfang einstieg übersicht dashboard navigation menü suche schnell finden strg k tastatur hilfe einführung tour",
    view: "dashboard",
    target: { view: "dashboard" },
    steps: [
      {
        id: "uebersicht",
        title: "Die Übersicht",
        text: "Nach der Anmeldung sehen Sie hier, ob alle Änderungen online sind, ob neue Anfragen da sind und was zu erledigen ist.",
        alt: "Die Übersicht der Verwaltung mit den Karten „Website-Stand“, „Neue Anfragen“ und „Zu erledigen“.",
      },
      {
        id: "seiten",
        title: "Zu den Seiten",
        text: "„Seiten bearbeiten“ öffnet die Übersicht aller Seiten. Dort beginnen fast alle Änderungen an der Website.",
        alt: "Die Karte „Website-Stand“ mit der Schaltfläche „Seiten bearbeiten“.",
      },
      {
        id: "navigation",
        title: "Alle Bereiche auf einen Blick",
        text: "Links finden Sie alle Bereiche, mit denen Sie arbeiten. Auf dem Handy öffnen Sie diese Leiste über „Mehr“.",
        alt: "Die Navigationsleiste links mit Übersicht, Webanalyse und den Bereichen Website und Tagesgeschäft.",
      },
      {
        id: "schnell-finden",
        title: "Schnell finden mit Strg + K",
        text: "Drücken Sie Strg + K (am Mac ⌘ + K) und tippen Sie los: Seiten, Einstellungen und Aktionen erscheinen sofort.",
        alt: "Das Fenster „Schnell finden“ mit dem Suchbegriff „Leistungen“ und den passenden Seiten als Treffer.",
      },
      {
        id: "hilfe",
        title: "Hilfe, wann immer Sie sie brauchen",
        text: "Das Fragezeichen oben rechts öffnet diese Anleitungen. „Einführung wiederholen“ zeigt die wichtigsten Handgriffe direkt in der Verwaltung.",
        alt: "Das Fragezeichen für die Hilfe oben rechts in der Kopfleiste der Verwaltung.",
      },
    ],
  },
  {
    id: "text-aendern",
    title: "Text auf einer Seite ändern",
    summary: "Seite wählen, Text anklicken, tippen und speichern.",
    minutes: 2,
    terms:
      "text ändern bearbeiten korrigieren tippfehler überschrift absatz schreiben seite inhalt speichern rückgängig startseite",
    view: "editor",
    target: { view: "pages", tour: "pages" },
    cover: "tippen",
    steps: [
      {
        id: "seite-waehlen",
        title: "Seite wählen",
        text: "Öffnen Sie „Seiten bearbeiten“ und klicken Sie auf die Karte der Seite. Die Startseite steht oben und hat ihre eigene Schaltfläche.",
        alt: "Die Seitenübersicht mit der großen Karte der Startseite und der Schaltfläche „Startseite bearbeiten“.",
      },
      {
        id: "text-anklicken",
        title: "Text anklicken",
        text: "Die Seite erscheint so, wie Besucher sie sehen. Klicken Sie direkt in die Überschrift oder den Absatz, den Sie ändern möchten.",
        alt: "Der Seiteneditor mit der Startseite; der Mauszeiger zeigt auf den Einleitungstext unter der großen Überschrift.",
      },
      {
        id: "tippen",
        title: "Einfach lostippen",
        text: "Schreiben Sie wie in einem Textprogramm. Rechts sehen Sie, welchen Abschnitt Sie bearbeiten; „Fertig“ schließt diesen Bereich wieder.",
        alt: "Der Einleitungstext der Startseite ist zum Bearbeiten markiert und um einen Satz ergänzt; rechts ist der Bereich „Ausgewählter Abschnitt“ geöffnet.",
      },
      {
        id: "speichern",
        title: "Speichern",
        text: "„Speichern“ oder Strg + S sichert Ihre Änderung als Entwurf. Online geht sie erst, wenn der Entwurf veröffentlicht wird.",
        alt: "Die Schaltfläche „Speichern“ oben rechts in der Leiste des Seiteneditors.",
      },
      {
        id: "rueckgaengig",
        title: "Vertippt? Kein Problem",
        text: "Der Pfeil „Rückgängig“ oder Strg + Z nimmt die letzte Änderung zurück. „Wiederholen“ stellt sie wieder her.",
        alt: "Die Pfeile „Rückgängig“ und „Wiederholen“ in der Leiste des Seiteneditors.",
      },
    ],
  },
  {
    id: "bild-austauschen",
    title: "Ein Bild austauschen",
    summary: "Foto auswählen oder hochladen, Ausschnitt und Beschreibung festlegen.",
    minutes: 2,
    terms:
      "bild foto austauschen ersetzen ändern porträt hochladen mediathek ausschnitt fokus bildbeschreibung alt-text alternativtext",
    view: "editor",
    target: { view: "editor", tour: "tap" },
    cover: "mediathek",
    steps: [
      {
        id: "bild-bearbeiten",
        title: "„Bild bearbeiten“ anklicken",
        text: "Jedes Bild in der Vorschau hat die Schaltfläche „Bild bearbeiten“. Ein Klick öffnet die Bildauswahl.",
        alt: "Das Porträt von Eva Lohmüller auf der Startseite mit der Schaltfläche „Bild bearbeiten“.",
      },
      {
        id: "mediathek",
        title: "Neues Foto aussuchen",
        text: "Unter „Aus der Mediathek auswählen“ ist das aktuelle Foto markiert. Ein Klick auf ein anderes ersetzt es sofort in der Vorschau.",
        alt: "Das Fenster „Bild bearbeiten“ mit der Auswahl von Bildern aus der Mediathek; das aktuelle Porträt ist markiert.",
      },
      {
        id: "hochladen",
        title: "Oder ein eigenes Foto hochladen",
        text: "„Neues Bild hochladen“ nimmt auch große Fotos direkt vom Handy und verkleinert sie selbst. Das Foto landet zugleich in den Medien.",
        alt: "Die Schaltfläche „Neues Bild hochladen“ im Fenster „Bild bearbeiten“.",
      },
      {
        id: "ausschnitt",
        title: "Ausschnitt festlegen",
        text: "Mit den neun Punkten bestimmen Sie, welcher Teil des Fotos sichtbar bleibt, bei Porträts zum Beispiel das Gesicht.",
        alt: "Die Einstellungen zum Bildausschnitt mit dem Raster aus neun Punkten.",
      },
      {
        id: "beschreibung",
        title: "Kurz beschreiben",
        text: "Die Bildbeschreibung sagt in wenigen Worten, was zu sehen ist. Sie wird vorgelesen und hilft Suchmaschinen.",
        alt: "Das Feld „Bildbeschreibung“ im Fenster „Bild bearbeiten“.",
      },
      {
        id: "speichern",
        title: "Ergebnis prüfen und speichern",
        text: "„Übernehmen“ schließt das Fenster. Prüfen Sie das Bild in der Vorschau und klicken Sie auf „Speichern“.",
        alt: "Der Seiteneditor mit dem Porträt von Eva Lohmüller und der hervorgehobenen Schaltfläche „Speichern“.",
      },
    ],
  },
  {
    id: "abschnitte",
    title: "Abschnitte hinzufügen, verschieben, ausblenden",
    summary: "Den Aufbau einer Seite mit Bausteinen aus der Bibliothek ändern.",
    minutes: 3,
    terms:
      "abschnitt baustein bibliothek hinzufügen einfügen verschieben reihenfolge ausblenden einblenden auge löschen entfernen seitenaufbau section co:mondi",
    view: "editor",
    target: { view: "editor", tour: "tap" },
    cover: "bibliothek",
    steps: [
      {
        id: "aufbau",
        title: "Der Seitenaufbau",
        text: "Links stehen alle Abschnitte der Seite in ihrer Reihenfolge. Ein Klick wählt einen Abschnitt aus und springt in der Vorschau dorthin.",
        alt: "Die Liste „Seitenaufbau“ links im Seiteneditor mit den Abschnitten der Startseite.",
      },
      {
        id: "hinzufuegen",
        title: "Abschnitt hinzufügen",
        text: "Die Leiste über dem gewählten Abschnitt fügt mit „Davor“ oder „Danach“ einen neuen Baustein ein.",
        alt: "Die Leiste über dem gewählten Abschnitt mit „Davor“, „Danach“, den Pfeilen, „Duplizieren“ und dem Papierkorb.",
      },
      {
        id: "bibliothek",
        title: "Baustein aussuchen",
        text: "Suchen Sie nach einem Zweck wie „Fragen“ oder „Kontakt“ oder wählen Sie eine Kategorie. Die eigenen Bausteine stehen unter „co:mondi“.",
        alt: "Die Abschnittsbibliothek mit Suchfeld, Kategorien und den Bausteinen der Kategorie „co:mondi“.",
      },
      {
        id: "verschieben",
        title: "Reihenfolge ändern",
        text: "Mit den Pfeilen im Seitenaufbau rückt ein Abschnitt nach oben oder unten.",
        alt: "Die Pfeile „nach oben“ und „nach unten“ an einem Abschnitt im Seitenaufbau.",
      },
      {
        id: "ausblenden",
        title: "Vorübergehend ausblenden",
        text: "Das Auge blendet einen Abschnitt aus, ohne seinen Inhalt zu löschen. Ein weiterer Klick zeigt ihn wieder.",
        alt: "Ein Abschnitt im Seitenaufbau mit dem Hinweis „Ausgeblendet“ und dem durchgestrichenen Auge.",
      },
      {
        id: "entfernen",
        title: "Entfernen, mit Rückweg",
        text: "Der Papierkorb entfernt einen Abschnitt nach einer Rückfrage. „Rückgängig“ holt ihn zurück, solange Sie im Editor sind.",
        alt: "Die Rückfrage zum Entfernen eines Abschnitts mit den Schaltflächen zum Behalten und Entfernen.",
      },
    ],
  },
  {
    id: "neue-seite",
    title: "Neue Seite oder Unterseite anlegen",
    summary: "Eine Seite mit eigener Adresse anlegen, auch unter „Leistungen“.",
    minutes: 3,
    terms:
      "neue seite anlegen erstellen unterseite bereich leistung adresse url pfad seo titel beschreibung navigation menü",
    view: "pages",
    target: { view: "pages" },
    cover: "angaben",
    steps: [
      {
        id: "neu",
        title: "„Neue Seite“",
        text: "Oben in der Seitenübersicht legt „Neue Seite“ eine Seite an. Sie bleibt ein Entwurf, bis sie veröffentlicht wird.",
        alt: "Die Seitenübersicht mit der Schaltfläche „Neue Seite“ oben rechts.",
      },
      {
        id: "unterseite",
        title: "Unterseite anlegen",
        text: "Das Menü „…“ einer Karte bietet „Unterseite anlegen“. Die Adresse beginnt dann schon mit der Adresse dieser Seite, etwa leistungen/.",
        alt: "Das geöffnete Menü der Karte „Vier Welten für eure Transformation“ (/leistungen) mit dem Eintrag „Unterseite anlegen“.",
      },
      {
        id: "angaben",
        title: "Name und Adresse",
        text: "Geben Sie einen kurzen Seitennamen ein; die Adresse ergänzt sich daraus. „Seite anlegen“ öffnet die neue Seite im Editor.",
        alt: "Das Fenster „Neue Seite anlegen“ mit dem Seitennamen „Teamworkshops“ und der Adresse „leistungen/teamworkshops“.",
      },
      {
        id: "seo",
        title: "Titel und Beschreibung für Suchmaschinen",
        text: "Rechts sind die Seiteneinstellungen schon geöffnet. Tragen Sie unter „Suchmaschinen“ einen SEO-Titel und eine kurze Seitenbeschreibung ein.",
        alt: "Die Seiteneinstellungen der neuen Seite mit den ausgefüllten Feldern „SEO-Titel“ und „Seitenbeschreibung“.",
      },
      {
        id: "uebersicht",
        title: "Speichern und wiederfinden",
        text: "Nach dem Speichern zeigt „Alle Seiten“ die neue Seite bei den anderen Leistungsseiten, mit „Noch nie veröffentlicht“. Ins Menü der Website kommt sie erst mit einem Link.",
        alt: "Die Karte der neuen Seite „Teamworkshops“ unter den Leistungsseiten mit dem Stand „Noch nie veröffentlicht“.",
      },
    ],
  },
  {
    id: "veroeffentlichen",
    title: "Änderungen prüfen und veröffentlichen",
    summary: "Sehen, was sich geändert hat, und den Entwurf online stellen.",
    minutes: 2,
    terms:
      "veröffentlichen online freigeben live entwurf prüfen vergleichen änderungen vorschau handy versionen wiederherstellen",
    view: "editor",
    publish: true,
    target: { view: "editor", tour: "publish" },
    cover: "pruefen",
    steps: [
      {
        id: "stand",
        title: "Was ist noch nicht online?",
        text: "Die Seitenübersicht zeigt oben, ob gespeicherte Änderungen warten. Der Filter „Mit Änderungen“ listet genau diese Seiten.",
        alt: "Die Seitenübersicht mit dem Hinweis auf gespeicherte Änderungen und dem Filter „Mit Änderungen“.",
      },
      {
        id: "karte",
        title: "Geänderte Seiten erkennen",
        text: "Karten mit „Änderungen nicht veröffentlicht“ zeigen, wo gearbeitet wurde. Ein Klick öffnet die Seite im Editor.",
        alt: "Die Karte der Startseite mit dem Stand „Änderungen nicht veröffentlicht“.",
      },
      {
        id: "vorschau",
        title: "Auch auf dem Handy prüfen",
        text: "Oben wechseln Sie zwischen Handy, Tablet und Desktop. So sehen Sie, wie Ihre Änderung auf jedem Gerät wirkt.",
        alt: "Der Seiteneditor in der Handy-Vorschau; der Umschalter für Handy, Tablet und Desktop ist hervorgehoben.",
      },
      {
        id: "veroeffentlichen",
        title: "Veröffentlichen",
        text: "„Veröffentlichen“ sichert noch offene Änderungen und zeigt Ihnen, was online gehen wird.",
        alt: "Die Schaltfläche „Veröffentlichen“ oben rechts im Seiteneditor.",
      },
      {
        id: "pruefen",
        title: "Vergleichen und freigeben",
        text: "Durchgestrichen steht der bisherige Text, darunter der neue. Passt alles, klicken Sie auf „Jetzt veröffentlichen“.",
        alt: "Das Fenster „Veröffentlichung prüfen“ mit dem alten und dem neuen Text des geänderten Abschnitts.",
      },
      {
        id: "versionen",
        title: "Frühere Fassung zurückholen",
        text: "Unter „Versionen“ finden Sie gespeicherte Stände. „Wiederherstellen“ lädt eine Fassung als neuen Entwurf.",
        alt: "Das Fenster mit den gespeicherten Versionen und der Schaltfläche „Wiederherstellen“.",
      },
    ],
  },
  {
    id: "medien",
    title: "Bilder hochladen und beschreiben",
    summary: "Dateien hochladen, wiederfinden, beschreiben und den Bildfokus setzen.",
    minutes: 2,
    terms:
      "medien mediathek bilder fotos hochladen upload suchen bildbeschreibung alt-text bildfokus verwendung porträt",
    view: "media",
    target: { view: "media" },
    cover: "beschreiben",
    steps: [
      {
        id: "hochladen",
        title: "Dateien hochladen",
        text: "Ziehen Sie Fotos auf das Feld oder klicken Sie auf „Dateien auswählen“. Große Fotos von Handy oder Kamera werden vor dem Hochladen automatisch verkleinert.",
        alt: "Das Feld „Bilder hochladen“ mit der Schaltfläche „Dateien auswählen“ im Bereich „Medien“.",
      },
      {
        id: "suchen",
        title: "Dateien wiederfinden",
        text: "Das Suchfeld über den Bildern findet Dateien nach Name oder Beschreibung.",
        alt: "Das Suchfeld „Dateien durchsuchen“ mit dem Suchbegriff „eva“ und dem Porträt von Eva Lohmüller als Treffer.",
      },
      {
        id: "beschreiben",
        title: "Bild beschreiben",
        text: "Klicken Sie ein Bild an und ergänzen Sie die Bildbeschreibung. Sie sagt in wenigen Worten, was zu sehen ist.",
        alt: "Das Fenster „Datei bearbeiten“ mit dem Porträt und dem Feld „Bildbeschreibung“.",
      },
      {
        id: "fokus",
        title: "Bildfokus setzen",
        text: "Der markierte Punkt bleibt sichtbar, wenn das Bild zugeschnitten wird. Bei Porträts wählen Sie den Punkt nahe am Gesicht.",
        alt: "Das Raster „Standard-Bildfokus“ mit neun Punkten.",
      },
      {
        id: "verwendung",
        title: "Wo wird die Datei verwendet?",
        text: "Unter „Verwendung“ stehen die Seiten, auf denen das Bild vorkommt. So sehen Sie vor dem Löschen, was betroffen ist.",
        alt: "Die Liste „Verwendung“ im Fenster „Datei bearbeiten“.",
      },
      {
        id: "speichern",
        title: "Speichern",
        text: "„Speichern“ übernimmt Beschreibung und Bildfokus sofort für diese Datei.",
        alt: "Die Schaltfläche „Speichern“ unten im Fenster „Datei bearbeiten“.",
      },
    ],
  },
  {
    id: "anfragen",
    title: "Anfragen lesen und bearbeiten",
    summary: "Nachrichten aus dem Kontaktformular öffnen, beantworten und ablegen.",
    minutes: 2,
    terms: "anfragen kontakt kontaktformular nachricht postfach antworten e-mail status erledigt spam notiz",
    view: "inquiries",
    target: { view: "inquiries" },
    cover: "oeffnen",
    steps: [
      {
        id: "liste",
        title: "Neue Anfragen",
        text: "Nachrichten aus dem Kontaktformular landen unter „Anfragen“. Neue sind markiert, die Zahl in der Navigation zeigt, wie viele es sind.",
        alt: "Die Liste der Anfragen mit drei Nachrichten; die neueste ist als „Neu“ markiert.",
      },
      {
        id: "oeffnen",
        title: "Anfrage lesen",
        text: "Ein Klick in der Liste zeigt die ganze Nachricht mit E-Mail-Adresse und Telefonnummer.",
        alt: "Eine geöffnete Anfrage mit Betreff, Absenderin, Kontaktdaten und Nachricht.",
      },
      {
        id: "antworten",
        title: "Per E-Mail antworten",
        text: "„Per E-Mail antworten“ öffnet Ihr E-Mail-Programm mit der Adresse der Absenderin oder des Absenders.",
        alt: "Die Schaltfläche „Per E-Mail antworten“ in der geöffneten Anfrage.",
      },
      {
        id: "status",
        title: "Status festlegen",
        text: "Setzen Sie die Anfrage auf „In Bearbeitung“ oder „Erledigt“. So sieht Ihr Team, was noch offen ist.",
        alt: "Die Auswahl „Bearbeitungsstatus“ mit dem Wert „In Bearbeitung“.",
      },
      {
        id: "notiz",
        title: "Interne Notiz",
        text: "Die Notiz sieht nur Ihr Team, nie die Person, die geschrieben hat. „Notiz speichern“ sichert sie.",
        alt: "Das Feld für die interne Notiz mit einem kurzen Vermerk und der Schaltfläche „Notiz speichern“.",
      },
    ],
  },
  {
    id: "praesentation",
    title: "Präsentation erstellen und teilen",
    summary: "Im co:mondi-Look anlegen, gemeinsam bearbeiten, teilen und herunterladen.",
    minutes: 4,
    terms:
      "präsentation folien vortrag pitch keynote powerpoint pptx pdf präsentieren kommentar teilen link versionen ki mcp claude offline startfolge welten planeten presentation slides deck comment share version ai",
    view: "presentations",
    target: { view: "presentations" },
    cover: "studio",
    steps: [
      {
        id: "neu",
        title: "Neue Präsentation",
        text: "Öffnen Sie „Präsentationen“ unter „Tagesgeschäft“ und klicken Sie auf „Neue Präsentation“. Vorhandene Präsentationen stehen mit Vorschau in der Liste.",
        alt: "Die Übersicht „Präsentationen“ mit der Schaltfläche „Neue Präsentation“ oben rechts.",
      },
      {
        id: "anlegen",
        title: "Ausgangspunkt wählen",
        text: "Die Startfolge erzählt die vier Welten von co:mondi; Sie können auch leer, mit einem Folienskript, einer PowerPoint-Datei oder „Mit KI“ beginnen. Farben, Schriften, Logo und Planeten kommen automatisch im co:mondi-Look.",
        alt: "Das Fenster „Neue Präsentation“ mit den Ausgangspunkten, dem Titel und der Sprache.",
      },
      {
        id: "studio",
        title: "Folien bearbeiten",
        text: "Klicken Sie auf einen Text und tippen Sie. „Folie hinzufügen“ in der Folienleiste holt Folien aus der Bibliothek; gespeichert wird automatisch.",
        alt: "Das Studio mit der Folienleiste links und der Titelfolie mit dem Ringplaneten in der Mitte.",
      },
      {
        id: "kommentare",
        title: "Gemeinsam bearbeiten",
        text: "Wer gerade mitarbeitet, steht oben. Kommentare gelten je Folie; mit @ erwähnen Sie jemanden aus dem Team.",
        alt: "Die Seitenleiste „Kommentare“ mit einem Kommentar zur aktuellen Folie und den Schaltflächen zum Erwähnen.",
      },
      {
        id: "teilen",
        title: "Teilen",
        text: "„Teilen“ erstellt ablaufende Links zum Ansehen oder Mitbearbeiten für Menschen ohne CMS-Zugang. Dort legen Sie auch fest, wer im Team mitarbeitet.",
        alt: "Die Seitenleiste „Teilen und Zugriff“ mit Teilen-Links, Zugriff im Team und dem Markenlook.",
      },
      {
        id: "herunterladen",
        title: "Herunterladen",
        text: "„Herunterladen“ erzeugt PDF, PowerPoint, eine Offline-Datei zum Präsentieren ohne Internet oder das Folienskript für eine KI. „Offline-Studio herunterladen“ in der Übersicht liefert das Studio mit Startfolge, etwa für einen KI-Chat mit Datei-Upload.",
        alt: "Das geöffnete Menü „Herunterladen“ mit PDF, PowerPoint, Offline-Datei, Folie als Bild und Folienskript.",
      },
    ],
  },
  {
    id: "profil",
    title: "Eigener Zugang: Passwort und Darstellung",
    summary: "Passwort ändern, hell oder dunkel wählen und die Sprache umstellen.",
    minutes: 1,
    terms:
      "profil konto zugang passwort ändern darstellung dunkel hell dark mode sprache englisch deutsch app benachrichtigungen",
    view: "account",
    target: { view: "account" },
    cover: "passwort",
    steps: [
      {
        id: "oeffnen",
        title: "„Mein Zugang“ öffnen",
        text: "Ihren Zugang finden Sie links unter „Einstellungen & Hilfe“. Auf dem Handy steht „Zugang“ in der Leiste unten.",
        alt: "Der Eintrag „Mein Zugang“ in der Navigation links.",
      },
      {
        id: "passwort",
        title: "Passwort ändern",
        text: "Geben Sie Ihr aktuelles und ein neues Passwort mit mindestens 12 Zeichen ein. Danach gilt nur noch das neue.",
        alt: "Die Felder „Aktuelles Passwort“ und „Neues Passwort“ mit der Schaltfläche „Passwort ändern“.",
      },
      {
        id: "darstellung",
        title: "Hell oder dunkel",
        text: "Wählen Sie, ob die Verwaltung hell, dunkel oder wie Ihr Gerät erscheint. Das gilt nur in diesem Browser.",
        alt: "Die Auswahl „Automatisch“, „Hell“ und „Dunkel“ unter „Darstellung der Verwaltung“.",
      },
      {
        id: "sprache",
        title: "Deutsch oder Englisch",
        text: "Oben rechts stellen Sie die Sprache der Verwaltung um. Die Website selbst bleibt dabei unverändert.",
        alt: "Der Umschalter „DE“ und „EN“ oben rechts in der Kopfleiste.",
      },
    ],
  },
];

/** What the signed-in person may do: the areas of the navigation and whether they may publish. */
export type GuideAccess = { mayOpen: (view: AdminView) => boolean; canPublish: boolean };

/** Guides for areas the person may open and with every right their steps need. */
export function visibleGuides(guides: readonly HelpGuide[], access: GuideAccess): HelpGuide[] {
  return guides.filter(
    guide => access.mayOpen(guide.view) && access.mayOpen(guide.target.view) && (!guide.publish || access.canPublish),
  );
}

/** Lower-case text the Help search looks through: title, summary, search words and every step, in the language shown. */
export function guideSearchText(guide: HelpGuide, t: (text: string) => string = text => text): string {
  return [t(guide.title), t(guide.summary), guide.terms, ...guide.steps.flatMap(step => [t(step.title), t(step.text)])]
    .join(" ")
    .toLocaleLowerCase("de");
}

/** Every text of the guides that the admin dictionary translates (titles, summaries, steps, alternative texts). */
export function guideTexts(guides: readonly HelpGuide[] = helpGuides): string[] {
  return guides.flatMap(guide => [
    guide.title,
    guide.summary,
    ...guide.steps.flatMap(step => [step.title, step.text, step.alt]),
  ]);
}

// ---------------------------------------------------------------------------------------------------------------
// Screenshot manifest (src/data/help-guides.json)
// ---------------------------------------------------------------------------------------------------------------

/** A rectangle in the coordinates of the screenshot (CSS pixels of the captured viewport, origin top left). */
export type GuideRect = { x: number; y: number; width: number; height: number; radius?: number };
export type GuideShot = {
  /** Public path of the picture, e.g. /admin-help/guides/text-aendern/1.webp. */
  src: string;
  /** Coordinate space of `highlight` and `cursor`: the viewport the picture was taken in. */
  width: number;
  height: number;
  highlight: GuideRect;
  cursor?: { x: number; y: number };
  /** Shows the picture enlarged around the highlight, for small details such as text being typed. */
  zoom?: number;
  bytes: number;
};
export type GuideCapture = {
  cover: { src: string; width: number; height: number; bytes: number; step: string };
  steps: Record<string, { desktop: GuideShot; mobile?: GuideShot }>;
};
export type GuideManifest = {
  version: 1;
  capturedAt: string;
  language: "de" | "en";
  guides: Record<string, GuideCapture>;
};

/** Checks the manifest against the guide texts; returns readable problems (empty when everything fits). */
export function manifestProblems(manifest: GuideManifest, guides: readonly HelpGuide[] = helpGuides): string[] {
  const problems: string[] = [];
  const inside = (shot: GuideShot, label: string) => {
    const { highlight: rect, cursor } = shot;
    if (!(shot.width > 0 && shot.height > 0)) problems.push(`${label}: Bildgröße fehlt`);
    if (!(rect.width >= 8 && rect.height >= 8)) problems.push(`${label}: Hervorhebung ist zu klein`);
    if (rect.x < 0 || rect.y < 0 || rect.x + rect.width > shot.width + 0.5 || rect.y + rect.height > shot.height + 0.5)
      problems.push(`${label}: Hervorhebung liegt außerhalb des Bildes`);
    if (cursor && (cursor.x < 0 || cursor.y < 0 || cursor.x > shot.width || cursor.y > shot.height))
      problems.push(`${label}: Mauszeiger liegt außerhalb des Bildes`);
    if (shot.zoom !== undefined && !(shot.zoom >= 1 && shot.zoom <= 3))
      problems.push(`${label}: Vergrößerung ${shot.zoom} liegt nicht zwischen 1 und 3`);
    if (!/^\/admin-help\/guides\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|avif)$/.test(shot.src))
      problems.push(`${label}: unerwarteter Bildpfad ${shot.src}`);
  };
  for (const guide of guides) {
    const capture = manifest.guides[guide.id];
    if (!capture) {
      problems.push(`${guide.id}: keine Bildschirmfotos`);
      continue;
    }
    if (guide.steps.length < 3 || guide.steps.length > 7)
      problems.push(`${guide.id}: ${guide.steps.length} Schritte (erwartet 3 bis 7)`);
    for (const step of guide.steps) {
      const shots = capture.steps[step.id];
      if (!shots) {
        problems.push(`${guide.id}/${step.id}: kein Bildschirmfoto`);
        continue;
      }
      inside(shots.desktop, `${guide.id}/${step.id} (Desktop)`);
      if (shots.mobile) inside(shots.mobile, `${guide.id}/${step.id} (Handy)`);
    }
    for (const id of Object.keys(capture.steps))
      if (!guide.steps.some(step => step.id === id)) problems.push(`${guide.id}/${id}: Bildschirmfoto ohne Schritt`);
  }
  for (const id of Object.keys(manifest.guides))
    if (!guides.some(guide => guide.id === id)) problems.push(`${id}: Bildschirmfotos ohne Anleitung`);
  return problems;
}
