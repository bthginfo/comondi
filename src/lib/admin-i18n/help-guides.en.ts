// English texts of the visual guides on the Help page (src/lib/help-guides.ts, help-guide-viewer.tsx), keyed by the
// German text like every admin text. The screenshots show the German interface; the viewer says so in English.
// tests/help-guides.test.ts checks that every guide text has an entry here or in the core dictionary.
export const adminHelpGuideEnglish: Readonly<Record<string, string>> = {
  // Viewer and Help page
  "ca. 1 Min.": "about 1 min.",
  "ca. {p1} Min.": "about {p1} min.",
  "Die Bildschirmfotos zeigen die deutsche Oberfläche.": "The screenshots show the German interface.",
  "Schritt für Schritt": "Step by step",
  "Bildschirmfotos aus Ihrer Verwaltung zeigen, wo Sie klicken.": "Screenshots of your workspace show where to click.",
  "1 Anleitung": "1 guide",
  "{p1} Anleitungen": "{p1} guides",
  "{p1} Schritte": "{p1} steps",
  Anleitung: "Guide",
  "Anleitung schließen": "Close guide",
  "Schritt {p1} von {p2}": "Step {p1} of {p2}",
  Schritte: "Steps",
  "Schritt {p1}: {p2}": "Step {p1}: {p2}",
  blättern: "browse",
  schließen: "close",
  "Im CMS zeigen": "Show in the CMS",
  "Öffnet „{p1}“ und zeigt dort die Schritte live.": "Opens “{p1}” and shows the steps there live.",
  "Öffnet „{p1}“.": "Opens “{p1}”.",
  "den Bereich": "the area",
  "Bebilderte Anleitungen Schritt für Schritt und kurze Erklärungen für die Arbeit mit Ihrer Website.":
    "Illustrated step-by-step guides and short explanations for working with your website.",
  "Weitere Anleitungen": "More guides",
  "Zu diesem Suchbegriff passen die bebilderten Anleitungen oben.": "The illustrated guides above match this search.",

  // Erste Schritte
  "Erste Schritte in der Verwaltung": "First steps in the workspace",
  "Übersicht, Seiten, Navigation, Schnell finden und Hilfe kennenlernen.":
    "Get to know the overview, pages, navigation, quick search and help.",
  "Die Übersicht": "The overview",
  "Nach der Anmeldung sehen Sie hier, ob alle Änderungen online sind, ob neue Anfragen da sind und was zu erledigen ist.":
    "After signing in you see here whether all changes are online, whether new enquiries have arrived and what is still to do.",
  "Die Übersicht der Verwaltung mit den Karten „Website-Stand“, „Neue Anfragen“ und „Zu erledigen“.":
    "The workspace overview with the cards “Website status”, “New enquiries” and “To do”.",
  "Zu den Seiten": "To the pages",
  "„Seiten bearbeiten“ öffnet die Übersicht aller Seiten. Dort beginnen fast alle Änderungen an der Website.":
    "“Edit pages” opens the overview of all pages. Almost every change to the website starts there.",
  "Die Karte „Website-Stand“ mit der Schaltfläche „Seiten bearbeiten“.":
    "The “Website status” card with the “Edit pages” button.",
  "Alle Bereiche auf einen Blick": "Every area at a glance",
  "Links finden Sie alle Bereiche, mit denen Sie arbeiten. Auf dem Handy öffnen Sie diese Leiste über „Mehr“.":
    "On the left you find every area you work with. On a phone, open this bar with “More”.",
  "Die Navigationsleiste links mit Übersicht, Webanalyse und den Bereichen Website und Tagesgeschäft.":
    "The navigation bar on the left with the overview, web analytics and the groups Website and Daily work.",
  "Schnell finden mit Strg + K": "Quick search with Ctrl + K",
  "Drücken Sie Strg + K (am Mac ⌘ + K) und tippen Sie los: Seiten, Einstellungen und Aktionen erscheinen sofort.":
    "Press Ctrl + K (⌘ + K on a Mac) and start typing: pages, settings and actions appear right away.",
  "Das Fenster „Schnell finden“ mit dem Suchbegriff „Leistungen“ und den passenden Seiten als Treffer.":
    "The quick search window with the search term “Leistungen” and the matching pages as results.",
  "Hilfe, wann immer Sie sie brauchen": "Help whenever you need it",
  "Das Fragezeichen oben rechts öffnet diese Anleitungen. „Einführung wiederholen“ zeigt die wichtigsten Handgriffe direkt in der Verwaltung.":
    "The question mark at the top right opens these guides. “Replay introduction” shows the most important steps right in the workspace.",
  "Das Fragezeichen für die Hilfe oben rechts in der Kopfleiste der Verwaltung.":
    "The question mark for help at the top right of the workspace header.",

  // Text ändern
  "Text auf einer Seite ändern": "Change text on a page",
  "Seite wählen, Text anklicken, tippen und speichern.": "Choose a page, click the text, type and save.",
  "Seite wählen": "Choose a page",
  "Öffnen Sie „Seiten bearbeiten“ und klicken Sie auf die Karte der Seite. Die Startseite steht oben und hat ihre eigene Schaltfläche.":
    "Open “Edit pages” and click the card of the page. The homepage is at the top and has its own button.",
  "Die Seitenübersicht mit der großen Karte der Startseite und der Schaltfläche „Startseite bearbeiten“.":
    "The page overview with the large homepage card and the “Edit homepage” button.",
  "Text anklicken": "Click the text",
  "Die Seite erscheint so, wie Besucher sie sehen. Klicken Sie direkt in die Überschrift oder den Absatz, den Sie ändern möchten.":
    "The page appears as visitors see it. Click right into the heading or paragraph you want to change.",
  "Der Seiteneditor mit der Startseite; der Mauszeiger zeigt auf den Einleitungstext unter der großen Überschrift.":
    "The page editor with the homepage; the pointer rests on the introduction below the large heading.",
  "Einfach lostippen": "Just start typing",
  "Schreiben Sie wie in einem Textprogramm. Rechts sehen Sie, welchen Abschnitt Sie bearbeiten; „Fertig“ schließt diesen Bereich wieder.":
    "Write as in a word processor. On the right you see which section you are editing; “Done” closes that panel again.",
  "Der Einleitungstext der Startseite ist zum Bearbeiten markiert und um einen Satz ergänzt; rechts ist der Bereich „Ausgewählter Abschnitt“ geöffnet.":
    "The homepage introduction is marked for editing and has an added sentence; the “Selected section” panel is open on the right.",
  "„Speichern“ oder Strg + S sichert Ihre Änderung als Entwurf. Online geht sie erst, wenn der Entwurf veröffentlicht wird.":
    "“Save” or Ctrl + S keeps your change as a draft. It goes online only when the draft is published.",
  "Die Schaltfläche „Speichern“ oben rechts in der Leiste des Seiteneditors.":
    "The “Save” button at the top right of the page editor bar.",
  "Vertippt? Kein Problem": "A typo? No problem",
  "Der Pfeil „Rückgängig“ oder Strg + Z nimmt die letzte Änderung zurück. „Wiederholen“ stellt sie wieder her.":
    "The “Undo” arrow or Ctrl + Z takes back the last change. “Redo” brings it back.",
  "Die Pfeile „Rückgängig“ und „Wiederholen“ in der Leiste des Seiteneditors.":
    "The “Undo” and “Redo” arrows in the page editor bar.",

  // Bild austauschen
  "Ein Bild austauschen": "Replace an image",
  "Foto auswählen oder hochladen, Ausschnitt und Beschreibung festlegen.":
    "Choose or upload a photo, set the crop and the description.",
  "„Bild bearbeiten“ anklicken": "Click “Edit image”",
  "Jedes Bild in der Vorschau hat die Schaltfläche „Bild bearbeiten“. Ein Klick öffnet die Bildauswahl.":
    "Every image in the preview has an “Edit image” button. One click opens the image selection.",
  "Das Porträt von Eva Lohmüller auf der Startseite mit der Schaltfläche „Bild bearbeiten“.":
    "Eva Lohmüller’s portrait on the homepage with the “Edit image” button.",
  "Neues Foto aussuchen": "Pick a new photo",
  "Unter „Aus der Mediathek auswählen“ ist das aktuelle Foto markiert. Ein Klick auf ein anderes ersetzt es sofort in der Vorschau.":
    "Under “Choose from media library” the current photo is marked. A click on another one replaces it in the preview at once.",
  "Das Fenster „Bild bearbeiten“ mit der Auswahl von Bildern aus der Mediathek; das aktuelle Porträt ist markiert.":
    "The “Edit image” window with images from the media library; the current portrait is marked.",
  "Oder ein eigenes Foto hochladen": "Or upload your own photo",
  "„Neues Bild hochladen“ nimmt auch große Fotos direkt vom Handy und verkleinert sie selbst. Das Foto landet zugleich in den Medien.":
    "“Upload new image” also takes large photos straight from your phone and reduces them itself. The photo is added to Media as well.",
  "Die Schaltfläche „Neues Bild hochladen“ im Fenster „Bild bearbeiten“.":
    "The “Upload new image” button in the “Edit image” window.",
  "Ausschnitt festlegen": "Set the crop",
  "Mit den neun Punkten bestimmen Sie, welcher Teil des Fotos sichtbar bleibt, bei Porträts zum Beispiel das Gesicht.":
    "The nine points decide which part of the photo stays visible, for portraits the face, for example.",
  "Die Einstellungen zum Bildausschnitt mit dem Raster aus neun Punkten.":
    "The crop settings with the grid of nine points.",
  "Kurz beschreiben": "Describe it briefly",
  "Die Bildbeschreibung sagt in wenigen Worten, was zu sehen ist. Sie wird vorgelesen und hilft Suchmaschinen.":
    "The image description says in a few words what can be seen. Screen readers read it out, and it helps search engines.",
  "Das Feld „Bildbeschreibung“ im Fenster „Bild bearbeiten“.":
    "The “Image description” field in the “Edit image” window.",
  "Ergebnis prüfen und speichern": "Check the result and save",
  "„Übernehmen“ schließt das Fenster. Prüfen Sie das Bild in der Vorschau und klicken Sie auf „Speichern“.":
    "“Apply” closes the window. Check the image in the preview and click “Save”.",
  "Der Seiteneditor mit dem Porträt von Eva Lohmüller und der hervorgehobenen Schaltfläche „Speichern“.":
    "The page editor with Eva Lohmüller’s portrait and the highlighted “Save” button.",

  // Abschnitte
  "Abschnitte hinzufügen, verschieben, ausblenden": "Add, move and hide sections",
  "Den Aufbau einer Seite mit Bausteinen aus der Bibliothek ändern.":
    "Change the structure of a page with building blocks from the library.",
  "Der Seitenaufbau": "The page structure",
  "Links stehen alle Abschnitte der Seite in ihrer Reihenfolge. Ein Klick wählt einen Abschnitt aus und springt in der Vorschau dorthin.":
    "On the left are all sections of the page in their order. A click selects a section and jumps to it in the preview.",
  "Die Liste „Seitenaufbau“ links im Seiteneditor mit den Abschnitten der Startseite.":
    "The “Page structure” list on the left of the page editor with the sections of the homepage.",
  "Die Leiste über dem gewählten Abschnitt fügt mit „Davor“ oder „Danach“ einen neuen Baustein ein.":
    "The bar above the selected section inserts a new block with “Before” or “After”.",
  "Die Leiste über dem gewählten Abschnitt mit „Davor“, „Danach“, den Pfeilen, „Duplizieren“ und dem Papierkorb.":
    "The bar above the selected section with “Before”, “After”, the arrows, “Duplicate” and the bin.",
  "Baustein aussuchen": "Pick a block",
  "Suchen Sie nach einem Zweck wie „Fragen“ oder „Kontakt“ oder wählen Sie eine Kategorie. Die eigenen Bausteine stehen unter „co:mondi“.":
    "Search for a purpose such as “questions” or “contact”, or choose a category. The website’s own blocks are under “co:mondi”.",
  "Die Abschnittsbibliothek mit Suchfeld, Kategorien und den Bausteinen der Kategorie „co:mondi“.":
    "The section library with search field, categories and the blocks of the “co:mondi” category.",
  "Reihenfolge ändern": "Change the order",
  "Mit den Pfeilen im Seitenaufbau rückt ein Abschnitt nach oben oder unten.":
    "The arrows in the page structure move a section up or down.",
  "Die Pfeile „nach oben“ und „nach unten“ an einem Abschnitt im Seitenaufbau.":
    "The “up” and “down” arrows on a section in the page structure.",
  "Vorübergehend ausblenden": "Hide for a while",
  "Das Auge blendet einen Abschnitt aus, ohne seinen Inhalt zu löschen. Ein weiterer Klick zeigt ihn wieder.":
    "The eye hides a section without deleting its content. Another click shows it again.",
  "Ein Abschnitt im Seitenaufbau mit dem Hinweis „Ausgeblendet“ und dem durchgestrichenen Auge.":
    "A section in the page structure marked “Hidden”, with the crossed-out eye.",
  "Entfernen, mit Rückweg": "Remove, with a way back",
  "Der Papierkorb entfernt einen Abschnitt nach einer Rückfrage. „Rückgängig“ holt ihn zurück, solange Sie im Editor sind.":
    "The bin removes a section after asking. “Undo” brings it back while you are in the editor.",
  "Die Rückfrage zum Entfernen eines Abschnitts mit den Schaltflächen zum Behalten und Entfernen.":
    "The question before removing a section, with the buttons to keep or remove it.",

  // Neue Seite
  "Neue Seite oder Unterseite anlegen": "Create a page or subpage",
  "Eine Seite mit eigener Adresse anlegen, auch unter „Leistungen“.":
    "Create a page with its own address, also below “Leistungen”.",
  "„Neue Seite“": "“New page”",
  "Oben in der Seitenübersicht legt „Neue Seite“ eine Seite an. Sie bleibt ein Entwurf, bis sie veröffentlicht wird.":
    "At the top of the page overview, “New page” creates a page. It stays a draft until it is published.",
  "Die Seitenübersicht mit der Schaltfläche „Neue Seite“ oben rechts.":
    "The page overview with the “New page” button at the top right.",
  "Das Menü „…“ einer Karte bietet „Unterseite anlegen“. Die Adresse beginnt dann schon mit der Adresse dieser Seite, etwa leistungen/.":
    "The “…” menu of a card offers “Add subpage”. The address then already starts with the address of that page, such as leistungen/.",
  "Das geöffnete Menü der Karte „Vier Welten für eure Transformation“ (/leistungen) mit dem Eintrag „Unterseite anlegen“.":
    "The open menu of the card “Vier Welten für eure Transformation” (/leistungen) with the entry “Add subpage”.",
  "Name und Adresse": "Name and address",
  "Geben Sie einen kurzen Seitennamen ein; die Adresse ergänzt sich daraus. „Seite anlegen“ öffnet die neue Seite im Editor.":
    "Enter a short page name; the address follows from it. “Create page” opens the new page in the editor.",
  "Das Fenster „Neue Seite anlegen“ mit dem Seitennamen „Teamworkshops“ und der Adresse „leistungen/teamworkshops“.":
    "The “Create a page” window with the page name “Teamworkshops” and the address “leistungen/teamworkshops”.",
  "Titel und Beschreibung für Suchmaschinen": "Title and description for search engines",
  "Rechts sind die Seiteneinstellungen schon geöffnet. Tragen Sie unter „Suchmaschinen“ einen SEO-Titel und eine kurze Seitenbeschreibung ein.":
    "The page settings are already open on the right. Under “Search engines”, enter an SEO title and a short page description.",
  "Die Seiteneinstellungen der neuen Seite mit den ausgefüllten Feldern „SEO-Titel“ und „Seitenbeschreibung“.":
    "The page settings of the new page with the “SEO title” and “Page description” fields filled in.",
  "Speichern und wiederfinden": "Save and find it again",
  "Nach dem Speichern zeigt „Alle Seiten“ die neue Seite bei den anderen Leistungsseiten, mit „Noch nie veröffentlicht“. Ins Menü der Website kommt sie erst mit einem Link.":
    "After saving, “All pages” shows the new page next to the other service pages, marked “Never published”. It appears in the website menu only once a link points to it.",
  "Die Karte der neuen Seite „Teamworkshops“ unter den Leistungsseiten mit dem Stand „Noch nie veröffentlicht“.":
    "The card of the new page “Teamworkshops” among the service pages, marked “Never published”.",

  // Veröffentlichen
  "Änderungen prüfen und veröffentlichen": "Review and publish changes",
  "Sehen, was sich geändert hat, und den Entwurf online stellen.": "See what has changed and put the draft online.",
  "Was ist noch nicht online?": "What is not online yet?",
  "Die Seitenübersicht zeigt oben, ob gespeicherte Änderungen warten. Der Filter „Mit Änderungen“ listet genau diese Seiten.":
    "The top of the page overview shows whether saved changes are waiting. The “With changes” filter lists exactly those pages.",
  "Die Seitenübersicht mit dem Hinweis auf gespeicherte Änderungen und dem Filter „Mit Änderungen“.":
    "The page overview with the note about saved changes and the “With changes” filter.",
  "Geänderte Seiten erkennen": "Spot changed pages",
  "Karten mit „Änderungen nicht veröffentlicht“ zeigen, wo gearbeitet wurde. Ein Klick öffnet die Seite im Editor.":
    "Cards marked “Changes not published” show where work was done. A click opens the page in the editor.",
  "Die Karte der Startseite mit dem Stand „Änderungen nicht veröffentlicht“.":
    "The homepage card marked “Changes not published”.",
  "Auch auf dem Handy prüfen": "Check on a phone too",
  "Oben wechseln Sie zwischen Handy, Tablet und Desktop. So sehen Sie, wie Ihre Änderung auf jedem Gerät wirkt.":
    "At the top you switch between phone, tablet and desktop. This shows how your change looks on every device.",
  "Der Seiteneditor in der Handy-Vorschau; der Umschalter für Handy, Tablet und Desktop ist hervorgehoben.":
    "The page editor in the phone preview; the switch for phone, tablet and desktop is highlighted.",
  "„Veröffentlichen“ sichert noch offene Änderungen und zeigt Ihnen, was online gehen wird.":
    "“Publish” saves any open changes and shows you what will go online.",
  "Die Schaltfläche „Veröffentlichen“ oben rechts im Seiteneditor.":
    "The “Publish” button at the top right of the page editor.",
  "Vergleichen und freigeben": "Compare and release",
  "Durchgestrichen steht der bisherige Text, darunter der neue. Passt alles, klicken Sie auf „Jetzt veröffentlichen“.":
    "The previous text is crossed out, the new one is below. If everything fits, click “Publish now”.",
  "Das Fenster „Veröffentlichung prüfen“ mit dem alten und dem neuen Text des geänderten Abschnitts.":
    "The “Review changes” window with the old and the new text of the changed section.",
  "Frühere Fassung zurückholen": "Bring back an earlier version",
  "Unter „Versionen“ finden Sie gespeicherte Stände. „Wiederherstellen“ lädt eine Fassung als neuen Entwurf.":
    "“Versions” lists saved states. “Restore” loads a version as a new draft.",
  "Das Fenster mit den gespeicherten Versionen und der Schaltfläche „Wiederherstellen“.":
    "The window with the saved versions and the “Restore” button.",

  // Medien
  "Bilder hochladen und beschreiben": "Upload and describe images",
  "Dateien hochladen, wiederfinden, beschreiben und den Bildfokus setzen.":
    "Upload files, find them again, describe them and set the focal point.",
  "Dateien hochladen": "Upload files",
  "Ziehen Sie Fotos auf das Feld oder klicken Sie auf „Dateien auswählen“. Große Fotos von Handy oder Kamera werden vor dem Hochladen automatisch verkleinert.":
    "Drag photos onto the field or click “Choose files”. Large photos from a phone or camera are reduced automatically before the upload.",
  "Das Feld „Bilder hochladen“ mit der Schaltfläche „Dateien auswählen“ im Bereich „Medien“.":
    "The “Upload images” field with the “Choose files” button in Media.",
  "Dateien wiederfinden": "Find files again",
  "Das Suchfeld über den Bildern findet Dateien nach Name oder Beschreibung.":
    "The search field above the images finds files by name or description.",
  "Das Suchfeld „Dateien durchsuchen“ mit dem Suchbegriff „eva“ und dem Porträt von Eva Lohmüller als Treffer.":
    "The file search with the term “eva” and Eva Lohmüller’s portrait as the result.",
  "Bild beschreiben": "Describe an image",
  "Klicken Sie ein Bild an und ergänzen Sie die Bildbeschreibung. Sie sagt in wenigen Worten, was zu sehen ist.":
    "Click an image and add the image description. It says in a few words what can be seen.",
  "Das Fenster „Datei bearbeiten“ mit dem Porträt und dem Feld „Bildbeschreibung“.":
    "The “Edit file” window with the portrait and the “Image description” field.",
  "Bildfokus setzen": "Set the focal point",
  "Der markierte Punkt bleibt sichtbar, wenn das Bild zugeschnitten wird. Bei Porträts wählen Sie den Punkt nahe am Gesicht.":
    "The marked point stays visible when the image is cropped. For portraits, choose the point near the face.",
  "Das Raster „Standard-Bildfokus“ mit neun Punkten.": "The “Default image focal point” grid with nine points.",
  "Wo wird die Datei verwendet?": "Where is the file used?",
  "Unter „Verwendung“ stehen die Seiten, auf denen das Bild vorkommt. So sehen Sie vor dem Löschen, was betroffen ist.":
    "“Used on” lists the pages that show the image. So you see what is affected before deleting it.",
  "Die Liste „Verwendung“ im Fenster „Datei bearbeiten“.": "The “Used on” list in the “Edit file” window.",
  "„Speichern“ übernimmt Beschreibung und Bildfokus sofort für diese Datei.":
    "“Save” applies the description and focal point to this file at once.",
  "Die Schaltfläche „Speichern“ unten im Fenster „Datei bearbeiten“.":
    "The “Save” button at the bottom of the “Edit file” window.",

  // Anfragen
  "Anfragen lesen und bearbeiten": "Read and handle enquiries",
  "Nachrichten aus dem Kontaktformular öffnen, beantworten und ablegen.":
    "Open, answer and file messages from the contact form.",
  "Nachrichten aus dem Kontaktformular landen unter „Anfragen“. Neue sind markiert, die Zahl in der Navigation zeigt, wie viele es sind.":
    "Messages from the contact form arrive in “Enquiries”. New ones are marked, and the number in the navigation shows how many there are.",
  "Die Liste der Anfragen mit drei Nachrichten; die neueste ist als „Neu“ markiert.":
    "The list of enquiries with three messages; the newest is marked “New”.",
  "Anfrage lesen": "Read an enquiry",
  "Ein Klick in der Liste zeigt die ganze Nachricht mit E-Mail-Adresse und Telefonnummer.":
    "A click in the list shows the whole message with email address and phone number.",
  "Eine geöffnete Anfrage mit Betreff, Absenderin, Kontaktdaten und Nachricht.":
    "An open enquiry with subject, sender, contact details and message.",
  "„Per E-Mail antworten“ öffnet Ihr E-Mail-Programm mit der Adresse der Absenderin oder des Absenders.":
    "“Reply by email” opens your email program with the sender’s address.",
  "Die Schaltfläche „Per E-Mail antworten“ in der geöffneten Anfrage.":
    "The “Reply by email” button in the open enquiry.",
  "Status festlegen": "Set the status",
  "Setzen Sie die Anfrage auf „In Bearbeitung“ oder „Erledigt“. So sieht Ihr Team, was noch offen ist.":
    "Set the enquiry to “In progress” or “Done”. Your team then sees what is still open.",
  "Die Auswahl „Bearbeitungsstatus“ mit dem Wert „In Bearbeitung“.": "The “Status” selection set to “In progress”.",
  "Die Notiz sieht nur Ihr Team, nie die Person, die geschrieben hat. „Notiz speichern“ sichert sie.":
    "Only your team sees the note, never the person who wrote in. “Save note” keeps it.",
  "Das Feld für die interne Notiz mit einem kurzen Vermerk und der Schaltfläche „Notiz speichern“.":
    "The internal note field with a short remark and the “Save note” button.",

  // Präsentations-Studio
  "Präsentation erstellen und teilen": "Create and share a presentation",
  "Im co:mondi-Look anlegen, gemeinsam bearbeiten, teilen und herunterladen.":
    "Create it in the co:mondi look, edit it together, share and download it.",
  "Neue Präsentation": "New presentation",
  "Öffnen Sie „Präsentationen“ unter „Tagesgeschäft“ und klicken Sie auf „Neue Präsentation“. Vorhandene Präsentationen stehen mit Vorschau in der Liste.":
    "Open “Presentations” under “Daily work” and click “New presentation”. Existing presentations are listed with a preview.",
  "Die Übersicht „Präsentationen“ mit der Schaltfläche „Neue Präsentation“ oben rechts.":
    "The “Presentations” overview with the “New presentation” button at the top right.",
  "Ausgangspunkt wählen": "Choose a starting point",
  "Die Startfolge erzählt die vier Welten von co:mondi; Sie können auch leer, mit einem Folienskript, einer PowerPoint-Datei oder „Mit KI“ beginnen. Farben, Schriften, Logo und Planeten kommen automatisch im co:mondi-Look.":
    "The starter deck tells the four worlds of co:mondi; you can also start blank, with a deck script, a PowerPoint file or “With AI”. Colours, fonts, logo and planets come in the co:mondi look automatically.",
  "Das Fenster „Neue Präsentation“ mit den Ausgangspunkten, dem Titel und der Sprache.":
    "The “New presentation” window with the starting points, the title and the language.",
  "Folien bearbeiten": "Edit slides",
  "Klicken Sie auf einen Text und tippen Sie. „Folie hinzufügen“ in der Folienleiste holt Folien aus der Bibliothek; gespeichert wird automatisch.":
    "Click a text and type. “Add slide” in the slide panel brings slides from the library; saving happens automatically.",
  "Das Studio mit der Folienleiste links und der Titelfolie mit dem Ringplaneten in der Mitte.":
    "The studio with the slide panel on the left and the title slide with the ringed planet in the middle.",
  "Gemeinsam bearbeiten": "Edit together",
  "Wer gerade mitarbeitet, steht oben. Kommentare gelten je Folie; mit @ erwähnen Sie jemanden aus dem Team.":
    "Whoever is working on it right now is shown at the top. Comments belong to a slide; @ mentions someone from the team.",
  "Die Seitenleiste „Kommentare“ mit einem Kommentar zur aktuellen Folie und den Schaltflächen zum Erwähnen.":
    "The “Comments” sidebar with a comment on the current slide and the buttons to mention people.",
  Teilen: "Share",
  "„Teilen“ erstellt ablaufende Links zum Ansehen oder Mitbearbeiten für Menschen ohne CMS-Zugang. Dort legen Sie auch fest, wer im Team mitarbeitet.":
    "“Share” creates expiring links to view or edit along for people without CMS access. It is also where you decide who on the team works on it.",
  "Die Seitenleiste „Teilen und Zugriff“ mit Teilen-Links, Zugriff im Team und dem Markenlook.":
    "The “Sharing and access” sidebar with share links, team access and the brand look.",
  Herunterladen: "Download",
  "„Herunterladen“ erzeugt PDF, PowerPoint, eine Offline-Datei zum Präsentieren ohne Internet oder das Folienskript für eine KI. „Offline-Studio herunterladen“ in der Übersicht liefert das Studio mit Startfolge, etwa für einen KI-Chat mit Datei-Upload.":
    "“Download” creates a PDF, PowerPoint, an offline file to present without internet or the deck script for an AI. “Download offline studio” in the overview gives you the studio with the starter deck, for example for an AI chat with file upload.",
  "Das geöffnete Menü „Herunterladen“ mit PDF, PowerPoint, Offline-Datei, Folie als Bild und Folienskript.":
    "The open “Download” menu with PDF, PowerPoint, offline file, slide as picture and deck script.",

  // Profil
  "Eigener Zugang: Passwort und Darstellung": "Your account: password and appearance",
  "Passwort ändern, hell oder dunkel wählen und die Sprache umstellen.":
    "Change your password, choose light or dark and switch the language.",
  "„Mein Zugang“ öffnen": "Open “My account”",
  "Ihren Zugang finden Sie links unter „Einstellungen & Hilfe“. Auf dem Handy steht „Zugang“ in der Leiste unten.":
    "Your account is on the left under “Settings & help”. On a phone, “Account” is in the bar at the bottom.",
  "Der Eintrag „Mein Zugang“ in der Navigation links.": "The “My account” entry in the navigation on the left.",
  "Geben Sie Ihr aktuelles und ein neues Passwort mit mindestens 12 Zeichen ein. Danach gilt nur noch das neue.":
    "Enter your current password and a new one with at least 12 characters. After that only the new one works.",
  "Die Felder „Aktuelles Passwort“ und „Neues Passwort“ mit der Schaltfläche „Passwort ändern“.":
    "The “Current password” and “New password” fields with the “Change password” button.",
  "Hell oder dunkel": "Light or dark",
  "Wählen Sie, ob die Verwaltung hell, dunkel oder wie Ihr Gerät erscheint. Das gilt nur in diesem Browser.":
    "Choose whether the workspace looks light, dark or follows your device. This applies to this browser only.",
  "Die Auswahl „Automatisch“, „Hell“ und „Dunkel“ unter „Darstellung der Verwaltung“.":
    "The choice “Automatic”, “Light” and “Dark” under “Workspace appearance”.",
  "Deutsch oder Englisch": "German or English",
  "Oben rechts stellen Sie die Sprache der Verwaltung um. Die Website selbst bleibt dabei unverändert.":
    "At the top right you switch the language of the workspace. The website itself stays as it is.",
  "Der Umschalter „DE“ und „EN“ oben rechts in der Kopfleiste.":
    "The “DE” and “EN” switch at the top right of the header.",
};
