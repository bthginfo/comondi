// Visual step-by-step guides of the Help page. The texts live here (German; English in admin-i18n/help-guides.en.ts),
// the screenshots and the position of each highlight come from src/data/help-guides.json, written by
// `npm run help:capture` (scripts/help-guides/capture.mjs, see docs/help-guides.md).
// Only everyday work is covered. Technical settings (e-mail delivery, security, roles, design, backups) keep their
// short text guides on the Help page.
import type { AdminLanguage } from "./admin-i18n/locale";

/** The areas of the CMS a guide may work in; the same ids as `AdminView` in admin-app.tsx. */
export type GuideView =
  | "dashboard"
  | "pages"
  | "editor"
  | "blog"
  | "media"
  | "inquiries"
  | "settings"
  | "account"
  | "appointments"
  | "commerce"
  | "newsletter"
  | "restaurant-menu"
  | "reservations"
  | "club"
  | "flyers"
  | "presentations";

/** Steps of the live tour a guide can start at ("Im CMS zeigen"); see guided-tour.tsx. */
export type GuideTourStep = "pages" | "tap" | "change" | "publish";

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
  /** Everyday search words besides title and step texts (German and English). */
  terms: string;
  /** The area the guide works in. The guide is hidden when the area is not in the person's navigation (role or module). */
  view: GuideView;
  /** `owner`: steps only the owner can do (publishing, the owner's password); `staff`: personal team accounts. */
  audience?: "owner" | "staff";
  /** Optional module the area belongs to (documentation and tests; the navigation decides whether it is there). */
  module?:
    | "consultations"
    | "commerce"
    | "newsletter"
    | "restaurantMenu"
    | "reservations"
    | "clubManagement"
    | "flyerStudio"
    | "presentationStudio";
  /** "Im CMS zeigen": the area to open, a settings tab, and where it fits the step of the live tour to start at. */
  target: { view: GuideView; settings?: "security" | "app"; tour?: GuideTourStep };
  /** Step whose screenshot is the picture on the card (default: the first). */
  cover?: string;
  steps: HelpGuideStep[];
};

export const helpGuides: HelpGuide[] = [
  {
    id: "erste-schritte",
    title: "Erste Schritte in der Verwaltung",
    summary: "„Heute“, alle Bereiche, „Was möchten Sie ändern?“ und die Hilfe.",
    minutes: 2,
    terms:
      "start anfang einstieg heute übersicht dashboard navigation menü suche schnell finden strg k tastatur hilfe einführung tour getting started overview search shortcut",
    view: "dashboard",
    target: { view: "dashboard" },
    steps: [
      {
        id: "uebersicht",
        title: "Heute",
        text: "Nach der Anmeldung sagt die Überschrift, wie es um Ihre Website steht. Alles ist online, oder Sie lesen, wie viele Änderungen warten.",
        alt: "Die Seite „Heute“ mit der Überschrift zum Stand der Website und dem Bild der Startseite.",
      },
      {
        id: "aufgaben",
        title: "Was als Nächstes ansteht",
        text: "Rechts steht der nächste sinnvolle Schritt, darunter stehen neue Anfragen. Ein Klick führt direkt an die richtige Stelle.",
        alt: "Der Hinweis „Als Nächstes“ mit dem Knopf, der an die passende Stelle führt.",
      },
      {
        id: "navigation",
        title: "Alle Bereiche auf einen Blick",
        text: "Links finden Sie alle Bereiche, mit denen Sie arbeiten dürfen. Auf dem Handy stehen die wichtigsten unten, alle weiteren unter „Mehr“.",
        alt: "Die Leiste links mit allen Bereichen der Verwaltung.",
      },
      {
        id: "schnell-finden",
        title: "Schreiben Sie, was Sie ändern möchten",
        text: "Klicken Sie unten auf „Was möchten Sie ändern?“ oder drücken Sie Strg + K (am Mac ⌘ + K). Tippen Sie los: Seiten, Texte, Bilder und Einstellungen erscheinen sofort.",
        alt: "Das geöffnete Feld „Was möchten Sie ändern?“ mit einem Suchbegriff und den passenden Treffern.",
      },
      {
        id: "hilfe",
        title: "Hilfe, wann immer Sie sie brauchen",
        text: "„Hilfe“ unten links öffnet diese Anleitungen. „Rundgang starten“ zeigt die wichtigsten Handgriffe direkt in der Verwaltung.",
        alt: "Der Eintrag „Hilfe“ unten in der Leiste links.",
      },
    ],
  },
  {
    id: "text-aendern",
    title: "Text auf einer Seite ändern",
    summary: "Seite wählen, Text anklicken, tippen und sichern.",
    minutes: 2,
    terms:
      "text ändern bearbeiten korrigieren tippfehler überschrift absatz schreiben seite inhalt speichern rückgängig edit text typo heading paragraph save undo",
    view: "editor",
    target: { view: "pages", tour: "pages" },
    cover: "tippen",
    steps: [
      {
        id: "seite-waehlen",
        title: "Seite wählen",
        text: "Öffnen Sie „Website“ und klicken Sie auf das Bild der Seite. Die Suche darüber findet jede Seite nach Titel oder Adresse.",
        alt: "Die Seitenübersicht mit der großen Karte der Startseite und dem Suchfeld darüber.",
      },
      {
        id: "text-anklicken",
        title: "Text anklicken",
        text: "Die Seite erscheint so, wie Besucher sie sehen. Klicken Sie direkt in die Überschrift oder den Absatz, den Sie ändern möchten.",
        alt: "Der Seiteneditor mit der Startseite; der Mauszeiger zeigt auf einen Absatz.",
      },
      {
        id: "tippen",
        title: "Einfach lostippen",
        text: "Schreiben Sie wie auf Papier. Die Leiste über der Seite zeigt, was Sie mit dem Text tun können: Größe, Ausrichtung und Farbe.",
        alt: "Der Absatz ist zum Bearbeiten markiert und um einen Satz ergänzt.",
      },
      {
        id: "speichern",
        title: "Sichern",
        text: "„Sichern“ oben rechts behält Ihre Änderungen als Entwurf, ebenso Strg + S. Besucher sehen sie erst nach dem Veröffentlichen.",
        alt: "Der Knopf „1 Änderung · Sichern“ oben rechts im Seiteneditor.",
      },
      {
        id: "rueckgaengig",
        title: "Vertippt? Kein Problem",
        text: "Der Pfeil „Rückgängig“ oder Strg + Z nimmt die letzte Änderung zurück. „Wiederholen“ stellt sie wieder her.",
        alt: "Die Pfeile „Rückgängig“ und „Wiederholen“ oben im Seiteneditor.",
      },
    ],
  },
  {
    id: "bild-austauschen",
    title: "Ein Bild austauschen",
    summary: "Foto auswählen oder hochladen, Ausschnitt und Beschreibung festlegen.",
    minutes: 2,
    terms:
      "bild foto austauschen ersetzen ändern hochladen mediathek ausschnitt fokus bildbeschreibung alt-text alternativtext image photo replace upload crop alt text",
    view: "editor",
    target: { view: "editor", tour: "tap" },
    cover: "mediathek",
    steps: [
      {
        id: "bild-bearbeiten",
        title: "Bild anklicken",
        text: "Klicken Sie auf ein Bild der Seite. Darüber erscheint, was damit geht: „Ersetzen“, „Ausschnitt“ und „Beschreibung“.",
        alt: "Ein gewähltes Bild im Seiteneditor, darüber die Leiste mit „Ersetzen“, „Ausschnitt“ und „Beschreibung“.",
      },
      {
        id: "mediathek",
        title: "Neues Foto aussuchen",
        text: "„Ersetzen“ öffnet Ihre Bilder. Ein Klick auf ein Foto genügt, es steht sofort auf der Seite.",
        alt: "Das Fenster „Bild auswählen“ mit Fotos aus den Medien.",
      },
      {
        id: "hochladen",
        title: "Oder ein eigenes Foto hochladen",
        text: "„Neues Bild hochladen“ nimmt auch große Fotos direkt vom Handy und verkleinert sie selbst. Das Foto landet zugleich in den Medien.",
        alt: "Die Schaltfläche „Neues Bild hochladen“ im Fenster „Bild auswählen“.",
      },
      {
        id: "ausschnitt",
        title: "Ausschnitt festlegen",
        text: "Klicken Sie auf „Ausschnitt“ und schieben Sie das Foto direkt auf der Seite zurecht, bis das Wichtige zu sehen ist. „Fertig“ schließt ab.",
        alt: "Ein Foto auf der Seite, das sich hinter seinem Rahmen verschieben lässt.",
      },
      {
        id: "beschreibung",
        title: "Kurz beschreiben",
        text: "Unter „Beschreibung“ steht in wenigen Worten, was zu sehen ist. Das wird vorgelesen und hilft Suchmaschinen.",
        alt: "Das Feld „Was ist auf dem Bild zu sehen?“ unter „Beschreibung“.",
      },
      {
        id: "uebernehmen",
        title: "Sichern",
        text: "Das neue Bild steht schon auf der Seite. „Sichern“ behält es als Entwurf, „Rückgängig“ bringt das alte zurück.",
        alt: "Der Knopf „Sichern“ oben rechts im Seiteneditor.",
      },
    ],
  },
  {
    id: "abschnitte",
    title: "Abschnitte hinzufügen, verschieben, ausblenden",
    summary: "Den Aufbau einer Seite mit Bausteinen aus der Bibliothek ändern.",
    minutes: 3,
    terms:
      "abschnitt baustein bibliothek hinzufügen einfügen verschieben reihenfolge ausblenden einblenden auge löschen entfernen seitenaufbau section block library add move hide remove",
    view: "editor",
    target: { view: "editor", tour: "tap" },
    cover: "bibliothek",
    steps: [
      {
        id: "aufbau",
        title: "Der Seitenaufbau",
        text: "„Aufbau“ zeigt links alle Abschnitte der Seite in ihrer Reihenfolge. Ein Klick wählt einen Abschnitt aus und bringt Sie dorthin.",
        alt: "Die Liste „Aufbau“ links im Seiteneditor mit den Abschnitten der Startseite.",
      },
      {
        id: "hinzufuegen",
        title: "Abschnitt hinzufügen",
        text: "Zwischen zwei Abschnitten steht auf der Seite ein Plus. In der Liste „Aufbau“ geht es auch mit „Abschnitt einfügen“.",
        alt: "Der Knopf „Abschnitt einfügen“ in der Liste „Aufbau“.",
      },
      {
        id: "bibliothek",
        title: "Abschnitt aussuchen",
        text: "Suchen Sie nach einem Zweck wie „Fragen“ oder „Kontakt“ und sehen Sie jeden Abschnitt gleich auf Ihrer eigenen Seite. „Einfügen“ setzt ihn dort ein.",
        alt: "Die Abschnittsbibliothek mit Suchfeld, Abschnitten und der eigenen Seite als Vorschau.",
      },
      {
        id: "verschieben",
        title: "Reihenfolge ändern",
        text: "Die Pfeile über der Seite rücken den gewählten Abschnitt nach oben oder unten. In der Liste „Aufbau“ lässt er sich auch ziehen.",
        alt: "Die Pfeile „Nach oben“ und „Nach unten“ in der Leiste über der Seite.",
      },
      {
        id: "ausblenden",
        title: "Vorübergehend ausblenden",
        text: "Das Auge blendet einen Abschnitt aus, ohne seinen Inhalt zu löschen. Ein weiterer Klick zeigt ihn wieder.",
        alt: "Das durchgestrichene Auge in der Leiste über der Seite, der Abschnitt ist ausgeblendet.",
      },
      {
        id: "entfernen",
        title: "Löschen, mit Rückweg",
        text: "Der Papierkorb löscht den gewählten Abschnitt sofort. „Rückgängig“ oder Strg + Z holt ihn zurück.",
        alt: "Der Pfeil „Rückgängig“ oben im Seiteneditor, nachdem ein Abschnitt gelöscht wurde.",
      },
    ],
  },
  {
    id: "veroeffentlichen",
    title: "Änderungen prüfen und veröffentlichen",
    summary: "Sehen, was sich geändert hat, und den Entwurf online stellen.",
    minutes: 2,
    terms:
      "veröffentlichen online freigeben live entwurf prüfen vergleichen änderungen vorschau handy smartphone versionen wiederherstellen publish review compare preview mobile versions restore",
    view: "editor",
    audience: "owner",
    target: { view: "editor", tour: "publish" },
    cover: "pruefen",
    steps: [
      {
        id: "stand",
        title: "Was ist noch nicht online?",
        text: "Die Seitenübersicht sagt oben in einem Satz, was noch nicht online ist. Der Filter „Mit Änderungen“ zeigt nur die geänderten Seiten.",
        alt: "Die Seitenübersicht mit dem Satz über offene Änderungen und dem Filter „Mit Änderungen“.",
      },
      {
        id: "karte",
        title: "Geänderte Seiten erkennen",
        text: "Unter jeder geänderten Seite steht, was anders ist als online. Ein Klick auf das Bild öffnet die Seite im Editor.",
        alt: "Die Karte der Startseite, unter dem Titel steht die offene Änderung.",
      },
      {
        id: "vorschau",
        title: "Auch auf dem Handy prüfen",
        text: "Unten auf der Arbeitsfläche wechseln Sie zwischen Computer, Handy und beiden nebeneinander. So sehen Sie, wie Ihre Änderung auf jedem Gerät wirkt.",
        alt: "Der Seiteneditor in der Handy-Ansicht, der Umschalter für Computer und Handy ist hervorgehoben.",
      },
      {
        id: "veroeffentlichen",
        title: "Veröffentlichen",
        text: "Der farbige Knopf „Veröffentlichen“ zeigt Ihnen zuerst, was online gehen wird. Noch offene Änderungen sichert er dabei selbst.",
        alt: "Die Schaltfläche „Veröffentlichen“ oben rechts im Seiteneditor.",
      },
      {
        id: "pruefen",
        title: "Vergleichen und freigeben",
        text: "Links steht jede Änderung in einem Satz, rechts Ihre Seite, vorher und nachher. Passt alles, klicken Sie auf „Jetzt veröffentlichen“.",
        alt: "Die Prüfung vor dem Veröffentlichen: links die Änderung, rechts die Seite mit der getönten Stelle.",
      },
      {
        id: "versionen",
        title: "Frühere Fassung zurückholen",
        text: "Klicken Sie oben auf den Namen der Seite und dann auf „Verlauf und frühere Fassungen“. Dort steht jede Veröffentlichung als Bild; „In den Entwurf holen“ macht sie wieder zu Ihrem Entwurf.",
        alt: "Der Verlauf mit kleinen Bildern früherer Veröffentlichungen.",
      },
    ],
  },
  {
    id: "beitrag",
    title: "Einen Beitrag schreiben",
    summary: "Beitrag anlegen, Text schreiben und einzeln veröffentlichen.",
    minutes: 3,
    terms:
      "beitrag blog artikel news aktuelles neuigkeiten schreiben anlegen autor datum veröffentlichen blog-einstellungen post article write publish blog settings",
    view: "blog",
    target: { view: "blog" },
    cover: "text",
    steps: [
      {
        id: "anlegen",
        title: "Beitrag anlegen",
        text: "Unter „Beiträge“ beginnen Sie mit „Beitrag schreiben“. Jeder Beitrag bleibt ein Entwurf, bis Sie ihn veröffentlichen.",
        alt: "Der Bereich „Beiträge“ mit der Schaltfläche „Beitrag schreiben“ oben rechts.",
      },
      {
        id: "angaben",
        title: "Titel und Angaben",
        text: "Titel, Einleitung und Titelbild stehen auf dem Blatt wie später auf der Website. Adresse, Datum und Texte für Google finden Sie unter „Angaben“.",
        alt: "Das Blatt eines neuen Beitrags mit Titel und Einleitung.",
      },
      {
        id: "text",
        title: "Text direkt schreiben",
        text: "Klicken Sie ins Blatt und schreiben Sie los. Das Plus an einer leeren Zeile fügt Bilder, Zitate und fertige Bausteine ein.",
        alt: "Der Beitrag mit einem Absatz, der gerade geschrieben wird.",
      },
      {
        id: "speichern",
        title: "Sichern oder veröffentlichen",
        text: "„Sichern“ hält den Stand fest, auf der Website bleibt alles wie vorher. „Veröffentlichen“ zeigt nur diesen Beitrag, andere Änderungen warten weiter.",
        alt: "Die Schaltflächen „Sichern“ oben links und „Veröffentlichen“ oben rechts.",
      },
      {
        id: "blog",
        title: "Den Blog einschalten",
        text: "Einen ausgeblendeten Blog sieht niemand, bis Sie unter der Überschrift „Einschalten“ wählen. Adresse und Aussehen stehen in den „Blog-Einstellungen“.",
        alt: "Die Übersicht der Beiträge mit dem Stand des Blogs unter der Überschrift.",
      },
    ],
  },
  {
    id: "medien",
    title: "Bilder hochladen und beschreiben",
    summary: "Dateien hochladen, beschreiben und den Bildfokus setzen.",
    minutes: 2,
    terms:
      "medien mediathek bilder fotos dateien hochladen upload bildbeschreibung alt-text bildfokus verwendung suchen media library images files describe focus usage",
    view: "media",
    target: { view: "media" },
    cover: "beschreiben",
    steps: [
      {
        id: "hochladen",
        title: "Dateien hochladen",
        text: "Ziehen Sie Fotos irgendwo auf die Bilderwand oder klicken Sie auf „Bilder hochladen“. Große Fotos von Handy oder Kamera werden vorher automatisch verkleinert.",
        alt: "Die Bilderwand im Bereich „Medien“ mit der Schaltfläche „Bilder hochladen“.",
      },
      {
        id: "suchen",
        title: "Dateien finden",
        text: "Die Suche findet Bilder nach Namen und Beschreibung. Ein Klick auf ein Bild öffnet es groß, die Pfeiltasten blättern weiter.",
        alt: "Die Suche über den Bildern der Mediathek.",
      },
      {
        id: "beschreiben",
        title: "Bild beschreiben",
        text: "Schreiben Sie in einem Satz, was zu sehen ist, zum Beispiel „Team beim Aufbau im Laden“. Das hilft Menschen, die sich Seiten vorlesen lassen, und Suchmaschinen.",
        alt: "Ein groß geöffnetes Bild mit dem Feld „Was ist zu sehen?“.",
      },
      {
        id: "fokus",
        title: "Bildfokus setzen",
        text: "Ziehen Sie den Ring auf das Wichtigste im Bild, dann bleibt es beim Zuschneiden sichtbar. Er gilt, wenn Sie das Bild neu einsetzen.",
        alt: "Ein groß geöffnetes Bild mit dem Ring auf der wichtigsten Stelle.",
      },
      {
        id: "verwendung",
        title: "Wo wird die Datei verwendet?",
        text: "Unter „Wird verwendet auf“ stehen die Seiten, auf denen das Bild vorkommt. Beschreibung und Ring werden von selbst gesichert.",
        alt: "Die Liste „Wird verwendet auf“ neben dem groß geöffneten Bild.",
      },
    ],
  },
  {
    id: "anfragen",
    title: "Anfragen bearbeiten",
    summary: "Nachrichten aus dem Kontaktformular lesen, einordnen und notieren.",
    minutes: 2,
    terms:
      "anfragen postfach inbox nachrichten kontaktformular e-mail status notiz erledigt csv export inquiries messages contact form note done",
    view: "inquiries",
    target: { view: "inquiries" },
    cover: "lesen",
    steps: [
      {
        id: "postfach",
        title: "Neue Anfragen",
        text: "Nachrichten aus dem Kontaktformular landen hier, auch ohne eingerichteten E-Mail-Versand. Neue Anfragen sind markiert.",
        alt: "Das Postfach „Anfragen“ mit der Liste der eingegangenen Nachrichten.",
      },
      {
        id: "lesen",
        title: "Anfrage lesen",
        text: "Ein Klick öffnet die Nachricht mit allen Angaben. E-Mail-Adresse und Telefonnummer öffnen direkt Ihr Mailprogramm oder Telefon.",
        alt: "Eine geöffnete Anfrage mit Name, E-Mail-Adresse, Telefonnummer und Nachricht.",
      },
      {
        id: "status",
        title: "Bearbeitungsstand festhalten",
        text: "Setzen Sie den Status, etwa „In Bearbeitung“ oder „Erledigt“. So weiß jeder, was noch offen ist.",
        alt: "Die Auswahl des Bearbeitungsstatus in der geöffneten Anfrage.",
      },
      {
        id: "notiz",
        title: "Interne Notiz",
        text: "Halten Sie Absprachen fest. Die Notiz wird gesichert, sobald Sie das Feld verlassen, und bleibt in der Verwaltung.",
        alt: "Das Feld für die interne Notiz unter der Nachricht.",
      },
      {
        id: "finden",
        title: "Suchen und exportieren",
        text: "Suche, „Offen“ und „Erledigt“ finden einzelne Anfragen. Der CSV-Export im Menü daneben enthält alle gespeicherten Anfragen.",
        alt: "Suche, „Offen“, „Erledigt“ und das Menü über der Liste der Anfragen.",
      },
    ],
  },
  {
    id: "zugang",
    title: "Passwort, Darstellung und Sprache",
    summary: "Das eigene Passwort ändern, hell oder dunkel und Deutsch oder Englisch wählen.",
    minutes: 1,
    terms:
      "profil konto zugang passwort ändern darstellung dunkel hell dark mode sprache deutsch englisch password appearance language account profile",
    view: "settings",
    audience: "owner",
    target: { view: "settings", settings: "security" },
    cover: "passwort",
    steps: [
      {
        id: "oeffnen",
        title: "Einstellungen öffnen",
        text: "Die Einstellungen finden Sie ganz unten in der Leiste links. Auf dem Handy stehen sie unter „Mehr“.",
        alt: "Der Eintrag „Einstellungen“ unten in der Leiste links.",
      },
      {
        id: "passwort",
        title: "Passwort ändern",
        text: "Unter „Zugang“ geben Sie Ihr aktuelles und zweimal das neue Passwort ein, mindestens 12 Zeichen. „Passwort ändern“ übernimmt es.",
        alt: "Die Karte „Passwort ändern“ mit den Feldern für das aktuelle und das neue Passwort.",
      },
      {
        id: "darstellung",
        title: "Hell oder dunkel",
        text: "Unter „App & Benachrichtigungen“ wählen Sie, ob die Verwaltung hell, dunkel oder wie Ihr Gerät erscheint. Das gilt nur in diesem Browser.",
        alt: "Die Auswahl „Automatisch“, „Hell“ und „Dunkel“ unter „Darstellung der Verwaltung“.",
      },
      {
        id: "sprache",
        title: "Deutsch oder Englisch",
        text: "Klicken Sie oben links auf den Namen der Website (am Handy unter „Mehr“) und wählen Sie die Sprache. Ihre Wahl gilt für diesen Browser.",
        alt: "Das Menü oben links mit der Auswahl zwischen Deutsch und Englisch.",
      },
    ],
  },
  {
    id: "mein-zugang",
    title: "Passwort, Darstellung und Sprache",
    summary: "Das eigene Passwort ändern, hell oder dunkel und Deutsch oder Englisch wählen.",
    minutes: 1,
    terms:
      "profil konto mein zugang passwort ändern darstellung dunkel hell dark mode sprache deutsch englisch password appearance language account profile",
    view: "account",
    audience: "staff",
    target: { view: "account" },
    cover: "passwort",
    steps: [
      {
        id: "oeffnen",
        title: "„Mein Zugang“ öffnen",
        text: "Ihren Zugang finden Sie unten in der Leiste links. Auf dem Handy steht er in der unteren Leiste oder unter „Mehr“.",
        alt: "Der Eintrag „Mein Zugang“ unten in der Leiste links.",
      },
      {
        id: "passwort",
        title: "Passwort ändern",
        text: "Geben Sie Ihr aktuelles und Ihr neues Passwort ein, mindestens 12 Zeichen. „Passwort ändern“ übernimmt es.",
        alt: "Die Felder „Aktuelles Passwort“ und „Neues Passwort“ unter „Mein Zugang“.",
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
        text: "Klicken Sie oben links auf den Namen der Website (am Handy unter „Mehr“) und wählen Sie die Sprache. Ihre Wahl gilt für diesen Browser.",
        alt: "Das Menü oben links mit der Auswahl zwischen Deutsch und Englisch.",
      },
    ],
  },
  // Optional modules: the area is only in the navigation while the module is on, and so is its guide.
  {
    id: "termine",
    title: "Termine freigeben",
    summary: "Zeitfenster für Erstgespräche anbieten und Buchungen sehen.",
    minutes: 2,
    module: "consultations",
    terms:
      "termine terminbuchung erstgespräch zeitfenster kalender buchung umbuchung absage appointments booking slots calendar",
    view: "appointments",
    target: { view: "appointments" },
    steps: [
      {
        id: "zeitfenster",
        title: "Zeitfenster eintragen",
        text: "Wählen Sie Datum, Uhrzeit und Dauer. „Freigeben“ macht den Termin auf Ihrer Website buchbar.",
        alt: "Die Zeile „Einzelne Zeit“ mit Datum, Uhrzeit, Dauer und der Schaltfläche „Freigeben“.",
      },
      {
        id: "liste",
        title: "Freie Zeitfenster",
        text: "Freie Zeiten stehen als Lücken im Tag, Buchungen mit Namen. Das Kreuz nimmt eine Zeit wieder heraus.",
        alt: "Ein Tag mit freien und gebuchten Zeiten in ihrer echten Länge.",
      },
      {
        id: "buchungen",
        title: "Buchungen im Blick",
        text: "Neue Buchungen, Umbuchungen und Absagen stehen oben unter „Das ist neu“, alle zusammen unter „Alle Buchungen“. Gäste erhalten einen persönlichen Link für Änderungen.",
        alt: "Die Ansicht „Alle Buchungen“ der Terminverwaltung.",
      },
    ],
  },
  {
    id: "shop",
    title: "Produkte im Shop pflegen",
    summary: "Produkt anlegen, Preis und Bild festlegen und den Shop veröffentlichen.",
    minutes: 3,
    module: "commerce",
    terms:
      "shop produkt produkte preis sortiment bestellungen kasse verkaufen veröffentlichen product price orders checkout sell",
    view: "commerce",
    target: { view: "commerce" },
    cover: "produkt",
    steps: [
      {
        id: "sortiment",
        title: "Ihr Sortiment",
        text: "Unter „Produkte“ stehen alle Produkte. „Produkt hinzufügen“ legt ein neues an, das zunächst privat im Entwurf bleibt.",
        alt: "Der Shop mit dem Reiter „Produkte“ und der Schaltfläche „Produkt hinzufügen“.",
      },
      {
        id: "produkt",
        title: "Name, Preis und Bild",
        text: "Tragen Sie Name, Preis und eine kurze Beschreibung ein und wählen Sie ein Bild. Erst „Im Shop anbieten“ macht es kaufbar.",
        alt: "Die Angaben eines Produkts mit Name, Preis und Beschreibung.",
      },
      {
        id: "bestellungen",
        title: "Bestellungen",
        text: "Unter „Bestellungen“ steht bei jeder Bestellung, was als Nächstes zu tun ist. Ein Druck darauf zeigt Adresse, Artikel und Beleg.",
        alt: "Der Reiter „Bestellungen“ im Shop.",
      },
      {
        id: "veroeffentlichen",
        title: "Speichern und veröffentlichen",
        text: "„Sichern“ in der Leiste unten bewahrt Ihre Arbeit auf. Erst „Vorschau und veröffentlichen“ ändert Produkte und Preise auf der Website.",
        alt: "Die Leiste unten im Shop mit der Schaltfläche „Sichern“.",
      },
    ],
  },
  {
    id: "speisekarte",
    title: "Speisen und Getränke pflegen",
    summary: "Rubriken und Einträge mit Preisen direkt auf die Karte schreiben und veröffentlichen.",
    minutes: 2,
    module: "restaurantMenu",
    terms:
      "speisekarte getränkekarte speisen getränke karte kategorie gericht preis portion restaurant menu food drinks dish price",
    view: "restaurant-menu",
    target: { view: "restaurant-menu" },
    cover: "eintrag",
    steps: [
      {
        id: "kategorie",
        title: "Rubrik anlegen",
        text: "Gliedern Sie Ihre Karte in Rubriken, etwa „Vorspeisen“ oder „Offene Weine“. „Neue Rubrik“ legt die nächste an.",
        alt: "Die Liste „Rubriken“ mit der Schaltfläche „Neue Rubrik“.",
      },
      {
        id: "eintrag",
        title: "Speise oder Getränk eintragen",
        text: "Name, Beschreibung und Preis schreiben Sie direkt auf die Karte. Mehrere Größen bekommen je einen eigenen Preis.",
        alt: "Ein Eintrag der Karte mit Name, Beschreibung und Preis.",
      },
      {
        id: "veroeffentlichen",
        title: "Speichern und veröffentlichen",
        text: "„Sichern“ in der Leiste unten bewahrt die Karte auf, „Veröffentlichen“ zeigt sie auf der Website. Alle Kartenabschnitte übernehmen die Änderung.",
        alt: "Die Leiste unten mit der Schaltfläche „Veröffentlichen“.",
      },
    ],
  },
  {
    id: "reservierungen",
    title: "Tischreservierungen annehmen",
    summary: "Tische und Zeiten festlegen, Anfragen annehmen oder ablehnen.",
    minutes: 3,
    module: "reservations",
    terms:
      "reservierung reservierungen tisch tische buchungszeiten anfrage zusage absage gäste restaurant reservations tables booking times accept decline",
    view: "reservations",
    target: { view: "reservations" },
    cover: "anfragen",
    steps: [
      {
        id: "tische",
        title: "Tische und Zeiten",
        text: "Unter „Tische und Zeiten“ legen Sie Ihre Tische, die buchbaren Zeiten je Wochentag und Schließtage fest.",
        alt: "Die Tische mit Namen und Plätzen, darunter die Zeiten.",
      },
      {
        id: "anfragen",
        title: "Anfragen prüfen",
        text: "Neue Anfragen stehen ganz oben, darunter der Tag mit den Tischen, die schon vergeben sind. „Alle“ zeigt jede Reservierung.",
        alt: "Eine neue Anfrage mit Datum, Uhrzeit, Personen und Tisch.",
      },
      {
        id: "zusagen",
        title: "Zusagen oder ablehnen",
        text: "„Zusagen“ hält den Tisch fest, „Ablehnen“ gibt ihn wieder frei. Beides lässt sich sechs Sekunden lang zurücknehmen, danach bekommt der Gast eine E-Mail, sofern der Versand eingerichtet ist.",
        alt: "Eine offene Anfrage mit den Schaltflächen „Ablehnen“ und „Zusagen“.",
      },
    ],
  },
  {
    id: "verein",
    title: "Ihren Verein verwalten",
    summary: "Teams, Mitglieder, Termine und Ergebnisse an einem Ort.",
    minutes: 4,
    module: "clubManagement",
    terms:
      "verein vereinsverwaltung mannschaft team trikot spieler mitglied mitglieder einladen einladung qr training spiel spielplan termin ergebnis trainer kader club members invite invitation match fixture result score squad coach",
    view: "club",
    target: { view: "club" },
    steps: [
      {
        id: "woche",
        title: "Die Woche im Verein",
        text: "Unter „Vereinsverwaltung“ sehen Sie die nächsten sieben Tage mit allen Trainings und Spielen. Die Überschrift sagt, was ansteht, daneben steht der nächste Schritt.",
        alt: "Der Anfang der Vereinsverwaltung mit der Überschrift zur Woche und dem Knopf für den nächsten Schritt.",
      },
      {
        id: "team",
        title: "Ein Team anlegen",
        text: "Öffnen Sie „Teams“ und klicken Sie auf „Team anlegen“. Name und Trikotfarbe genügen für den Anfang.",
        alt: "Das Formular für ein neues Team mit Trikot, Farben und Namen.",
      },
      {
        id: "mitglieder",
        title: "Mitglieder einladen",
        text: "Unter „Personen“ öffnet „Einladen“ ein kurzes Formular. Danach zeigen Sie der Person einen QR-Code oder schicken ihr den Link.",
        alt: "Das Formular für eine Einladung mit Name, E-Mail-Adresse und Teams.",
      },
      {
        id: "termin",
        title: "Training oder Spiel eintragen",
        text: "Klicken Sie in der Woche beim passenden Tag auf das Plus, am Handy auf „Termin eintragen“, und wählen Sie Training oder Spiel. Team, Tag und Uhrzeit genügen, die Mitglieder sagen in ihrem Bereich zu oder ab.",
        alt: "Das Formular für einen Termin mit der Wahl zwischen Training und Spiel, Team, Tag und Uhrzeit.",
      },
      {
        id: "ergebnis",
        title: "Ein Ergebnis eintragen",
        text: "Nach dem Spiel genügen zwei Zahlen. Mit „Auf der Website zeigen“ stehen Termin und Ergebnis auch auf Ihrer Website.",
        alt: "Das Fenster für das Ergebnis mit zwei großen Zahlen und dem Schalter für die Website.",
      },
    ],
  },
  {
    id: "newsletter",
    title: "Einen Newsletter schreiben",
    summary: "Ausgabe anlegen, Empfänger wählen und nach einem Test versenden.",
    minutes: 3,
    module: "newsletter",
    terms:
      "newsletter ausgabe e-mail rundschreiben empfänger gruppen abonnenten versand test issue recipients groups subscribers send",
    view: "newsletter",
    target: { view: "newsletter" },
    cover: "ausgabe",
    steps: [
      {
        id: "neu",
        title: "Neue Ausgabe",
        text: "Unter „Ausgaben“ beginnen Sie mit „Neue Ausgabe“. Entwürfe und versendete Ausgaben bleiben hier gesammelt.",
        alt: "Der Bereich „Newsletter“ mit der Schaltfläche „Neue Ausgabe“.",
      },
      {
        id: "ausgabe",
        title: "Ausgabe gestalten",
        text: "Betreff, Text und Bilder schreiben Sie direkt in den Brief, daneben steht die Mail wie am Handy. Unten führt der Weg über „Test an mich“ und „Empfänger ansehen“ zum Senden.",
        alt: "Eine Newsletter-Ausgabe als Brief, daneben die Mail am Handy.",
      },
      {
        id: "empfaenger",
        title: "Leser und Gruppen",
        text: "Unter „Leser“ stehen alle bestätigten Adressen. Jede lässt sich Gruppen zuordnen, wenn eine Ausgabe nur an einen Teil gehen soll.",
        alt: "Der Reiter „Leser“ mit der Liste der Adressen.",
      },
      {
        id: "einrichtung",
        title: "Einrichtung",
        text: "Unter „Einrichtung“ schalten Sie den Newsletter ein. Versendet wird erst, wenn der E-Mail-Versand eingerichtet ist.",
        alt: "Der Reiter „Einrichtung“ des Newsletters.",
      },
    ],
  },
  {
    id: "flyer",
    title: "Design gestalten",
    summary: "Format und Vorlage wählen, Text, Grafik und Position anpassen und herunterladen.",
    minutes: 3,
    module: "flyerStudio",
    terms:
      "design studio social post story reel video flyer falzflyer aushang plakat postkarte gutschein einladung drucksache druck drucken pdf vorlage grafik form pfeil schrift beschnitt print leaflet notice poster postcard voucher invitation template graphic shape arrow font bleed",
    view: "flyers",
    target: { view: "flyers" },
    cover: "vorlage",
    steps: [
      {
        id: "neu",
        title: "Neues Design",
        text: "Öffnen Sie „Design Studio“ in der Leiste links und wählen Sie ein Format im Regal oder „Neues Design“. Angefangene Designs liegen darunter unter „Weiterarbeiten“.",
        alt: "Das Design Studio mit den Formaten als Regal und der Schaltfläche „Neues Design“ oben rechts.",
      },
      {
        id: "vorlage",
        title: "Vorlage wählen",
        text: "Wählen Sie oben das Format; ein Klick auf eine Vorlage legt das Design an und öffnet es. Name, Kontaktdaten, Öffnungszeiten, Logo, Farben und Schriften kommen aus Ihrer Website.",
        alt: "Das Fenster „Neues Design“ mit den Formaten oben und den Vorlagen darunter.",
      },
      {
        id: "text",
        title: "Text ändern",
        text: "Doppelklicken Sie auf einen Text und tippen Sie. Schrift, Größe und Farbe stehen in der Leiste, die beim Auswählen erscheint, der Rest unter „Alle Einstellungen“.",
        alt: "Der Editor mit einer markierten Überschrift und der Leiste für Schrift, Größe und Farbe.",
      },
      {
        id: "grafik",
        title: "Grafik oder Form einfügen",
        text: "„Grafiken“ fügt Wellen, Muster, Rahmen und Akzente in den Farben Ihrer Website ein, „Formen“ Flächen, Linien und Pfeile.",
        alt: "Das Fenster „Grafiken“ mit Suche, Kategorien, Farben und Vorschaubildern.",
      },
      {
        id: "position",
        title: "Ausrichten",
        text: "Beim Ziehen zeigen Hilfslinien die Mitte und gleiche Abstände. „Position“ zentriert, richtet aus und verteilt die Auswahl.",
        alt: "Das Fenster „Position“ mit den Schaltflächen zum Ausrichten und „Auf der Seite zentrieren“.",
      },
      {
        id: "pdf",
        title: "Herunterladen",
        text: "Unter „Herunterladen“ wählen Sie zuerst, wofür Sie die Datei brauchen; daraus wird ein PDF oder ein Bild als PNG, JPG oder WebP. „Für die Druckerei“ ergänzt 3 mm Beschnitt und Schnittmarken, darunter steht, ob Ränder, Bildschärfe und QR-Codes stimmen.",
        alt: "Das Fenster „Herunterladen“ mit Formatwahl, Vorschau und Prüfung.",
      },
    ],
  },
  {
    id: "praesentation",
    title: "Präsentation erstellen und teilen",
    summary: "In den Farben der Website anlegen, gemeinsam bearbeiten, vorführen, teilen und herunterladen.",
    minutes: 4,
    module: "presentationStudio",
    terms:
      "präsentation folien vortrag pitch keynote powerpoint pptx pdf präsentieren kommentar teilen link versionen ki mcp claude offline presentation slides deck comment share version ai",
    view: "presentations",
    target: { view: "presentations" },
    cover: "studio",
    steps: [
      {
        id: "neu",
        title: "Neue Präsentation",
        text: "Öffnen Sie „Präsentationen“ in der Leiste links und klicken Sie auf einen Foliensatz im Regal oder auf „Neue Präsentation“. Angefangene Präsentationen liegen darunter unter „Weiterarbeiten“.",
        alt: "Der Bereich „Präsentationen“ mit den Foliensätzen im Regal und der Schaltfläche „Neue Präsentation“ oben rechts.",
      },
      {
        id: "anlegen",
        title: "Ausgangspunkt wählen",
        text: "Beginnen Sie mit fertigen Folien, leer, mit einer PowerPoint-Datei, mit einer Datei für unterwegs oder „Mit KI“. Farben, Schriften und Logo kommen aus Ihrer Website.",
        alt: "Das Fenster „Neue Präsentation“ mit den fünf Wegen links, den vier Foliensätzen, dem Titel und der Sprache.",
      },
      {
        id: "studio",
        title: "Folien bearbeiten",
        text: "Klicken Sie auf einen Text und tippen Sie, mit + kommen Folien aus der Bibliothek dazu; gespeichert wird automatisch. „Vorführen“ zeigt die Folien randlos auf dem ganzen Bildschirm.",
        alt: "Das Studio mit der Folienleiste links, der Titelfolie in der Mitte und den Sprechernotizen darunter.",
      },
      {
        id: "kommentare",
        title: "Gemeinsam bearbeiten",
        text: "Wer gerade mitarbeitet, steht oben. Kommentare gelten je Folie; mit @ erwähnen Sie jemanden aus dem Team.",
        alt: "Das Blatt „Kommentare“ neben der Folie mit einem Kommentar und den Schaltflächen zum Erwähnen.",
      },
      {
        id: "teilen",
        title: "Teilen",
        text: "„Teilen“ erstellt ablaufende Links zum Ansehen oder Mitbearbeiten für Menschen ohne CMS-Zugang. Dort legen Sie auch fest, wer im Team mitarbeitet.",
        alt: "Das Blatt „Teilen und Zugriff“ neben der Folie mit Links, Rechten im Team und dem Aussehen.",
      },
      {
        id: "herunterladen",
        title: "Herunterladen",
        text: "„Herunterladen“ erzeugt PDF, PowerPoint, ein Bild der Folie, den Text der Folien oder eine Datei für unterwegs, die ohne Internet vorführt. Für einen KI-Chat, der Dateien liest, gibt es in der Übersicht unter „Folien von einer KI schreiben lassen“ eine eigene Datei.",
        alt: "Das geöffnete Menü „Herunterladen“ mit PDF, PowerPoint, Datei für unterwegs, Bild der Folie und Text der Folien.",
      },
    ],
  },
];

/** What the signed-in person may do: the areas of their navigation (role and modules) and whether they own the CMS. */
export type GuideAccess = { views: readonly string[]; owner: boolean };

/** Guides for areas in the person's navigation, written for their role. */
export function visibleGuides(guides: readonly HelpGuide[], access: GuideAccess): HelpGuide[] {
  return guides.filter(
    guide =>
      access.views.includes(guide.view) &&
      access.views.includes(guide.target.view) &&
      (!guide.audience || guide.audience === (access.owner ? "owner" : "staff")),
  );
}

/** Lower-case text the Help search looks through, in the language shown: title, summary, search words and every step. */
export function guideSearchText(
  guide: HelpGuide,
  t: (text: string) => string = text => text,
  language: AdminLanguage = "de",
): string {
  return [t(guide.title), t(guide.summary), guide.terms, ...guide.steps.flatMap(step => [t(step.title), t(step.text)])]
    .join(" ")
    .toLocaleLowerCase(language);
}

/** Every German text of the guides; each needs an English translation in admin-i18n/help-guides.en.ts. */
export function guideTexts(guides: readonly HelpGuide[] = helpGuides): string[] {
  return [
    ...new Set(
      guides.flatMap(guide => [
        guide.title,
        guide.summary,
        ...guide.steps.flatMap(step => [step.title, step.text, step.alt]),
      ]),
    ),
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Screenshot manifest (src/data/help-guides.json)
// ---------------------------------------------------------------------------------------------------------------

export const guideLanguages = ["de", "en"] as const satisfies readonly AdminLanguage[];

/** A rectangle in the coordinates of the screenshot (CSS pixels of the captured viewport, origin top left). */
export type GuideRect = { x: number; y: number; width: number; height: number; radius?: number };
export type GuideShot = {
  /** Public path of the picture, e.g. /admin-help/guides/de/text-aendern/1.webp. */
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
export type GuideCover = { src: string; width: number; height: number; bytes: number; step: string };
export type GuideCapture = { cover: GuideCover; steps: Record<string, GuideShot> };
export type GuideManifest = {
  version: 2;
  capturedAt: string;
  viewport: { width: number; height: number };
  languages: Partial<Record<AdminLanguage, Record<string, GuideCapture>>>;
};

/** Pictures of one guide in the CMS language, falling back to German when a language has not been captured. */
export function guideCapture(
  manifest: GuideManifest,
  guideId: string,
  language: AdminLanguage,
): GuideCapture | undefined {
  return manifest.languages[language]?.[guideId] ?? manifest.languages.de?.[guideId];
}

/** Each picture file once, with its size (steps that look the same share one file). */
export function manifestFiles(manifest: GuideManifest): Map<string, number> {
  const files = new Map<string, number>();
  for (const captures of Object.values(manifest.languages))
    for (const capture of Object.values(captures ?? {})) {
      files.set(capture.cover.src, capture.cover.bytes);
      for (const shot of Object.values(capture.steps)) files.set(shot.src, shot.bytes);
    }
  return files;
}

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
    if (!/^\/admin-help\/guides\/(de|en)\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(shot.src))
      problems.push(`${label}: unerwarteter Bildpfad ${shot.src}`);
  };
  for (const language of guideLanguages) {
    const captures = manifest.languages[language];
    if (!captures) {
      problems.push(`${language}: keine Bildschirmfotos`);
      continue;
    }
    for (const guide of guides) {
      const capture = captures[guide.id];
      if (!capture) {
        problems.push(`${language}/${guide.id}: keine Bildschirmfotos`);
        continue;
      }
      if (guide.steps.length < 3 || guide.steps.length > 7)
        problems.push(`${guide.id}: ${guide.steps.length} Schritte (erwartet 3 bis 7)`);
      if (!guide.steps.some(step => step.id === capture.cover.step))
        problems.push(`${language}/${guide.id}: Titelbild ohne Schritt`);
      for (const step of guide.steps) {
        const shot = capture.steps[step.id];
        if (!shot) {
          problems.push(`${language}/${guide.id}/${step.id}: kein Bildschirmfoto`);
          continue;
        }
        inside(shot, `${language}/${guide.id}/${step.id}`);
      }
      for (const id of Object.keys(capture.steps))
        if (!guide.steps.some(step => step.id === id))
          problems.push(`${language}/${guide.id}/${id}: Bildschirmfoto ohne Schritt`);
    }
    for (const id of Object.keys(captures))
      if (!guides.some(guide => guide.id === id)) problems.push(`${language}/${id}: Bildschirmfotos ohne Anleitung`);
  }
  return problems;
}
