/**
 * The German talks address their audience with "Sie". A website that speaks to people as "ihr" says so in its brand
 * package (`"address": "ihr"` in brands/site/brand.json); then these sentences take the place of the formal ones.
 * tests/presentation-start-deck.test.ts checks that every pair is used and that no formal address is left.
 */
export type DeckAddress = "Sie" | "ihr";

const INFORMAL: [formal: string, informal: string][] = [
  // Vorhaben, Unternehmen, Angebot, Workshop (start-decks.ts)
  ["dass Sie da sind. In zwanzig Minuten wissen Sie,", "dass ihr da seid. In zwanzig Minuten wisst ihr,"],
  ["wie Sie mit uns anfangen", "wie ihr mit uns anfangt"],
  ["Guten Tag und danke für die Einladung. Ich zeige Ihnen", "Hallo und danke für die Einladung. Ich zeige euch"],
  ["Was wir für Sie tun", "Was wir für euch tun"],
  ["bleibt eine Person für Sie da", "bleibt eine Person für euch da"],
  ["Alles Weitere entscheiden Sie danach", "Alles Weitere entscheidet ihr danach"],
  ["Sie schreiben uns, worum", "Ihr schreibt uns, worum"],
  ["Sie wissen vorher, was", "Ihr wisst vorher, was"],
  ["Was Sie erwarten dürfen", "Was ihr erwarten dürft"],
  ["Ansprechperson bei Ihnen", "Ansprechperson bei euch"],
  ["Das bekommen Sie", "Das bekommt ihr"],
  ["Links ist Ihr Anteil", "Links ist euer Anteil"],
  ["sprechen Sie mit derselben Person", "sprecht ihr mit derselben Person"],
  ["Stellen Sie sich an dieser Stelle selbst vor", "Stellt euch an dieser Stelle selbst vor"],
  ["Nennen Sie jetzt Ihre Nummer und lassen Sie die Folie", "Nennt jetzt eure Nummer und lasst die Folie"],
  ["Danke für Ihre Zeit. Am Ende möchte ich mit Ihnen", "Danke für eure Zeit. Am Ende möchte ich mit euch"],
  ["Sie wollen weniger Aufwand", "Ihr wollt weniger Aufwand"],
  ["haben wir Ihr Anliegen", "haben wir euer Anliegen"],
  ["was Ihnen wirklich hilft", "was euch wirklich hilft"],
  ["Ihr Team probiert alles aus", "Euer Team probiert alles aus"],
  ["das Sie behalten", "das ihr behaltet"],
  ["Schulung für Ihr Team", "Schulung für euer Team"],
  ["Nennen Sie hier Ihre beiden Preise", "Nennt hier eure beiden Preise"],
  [
    "Nennen Sie hier den frühesten Termin, den Sie halten können",
    "Nennt hier den frühesten Termin, den ihr halten könnt",
  ],
  ["Das brauchen wir von Ihnen", "Das brauchen wir von euch"],
  ["Wir schicken Ihnen eine", "Wir schicken euch eine"],
  ["Passt das für Sie?", "Passt das für euch?"],
  ["Zeit für Ihre Fragen mitgebracht", "Zeit für eure Fragen mitgebracht"],
  ["Schicken Sie das Protokoll", "Schickt das Protokoll"],
  ["Unser Angebot für Sie", "Unser Angebot für euch"],
  // Projektstart bis Neu im Team (start-deck-texts.ts)
  ["Fragen Sie in die Runde", "Fragt in die Runde"],
  ["was wir heute von Ihnen brauchen", "was wir heute von euch brauchen"],
  ["Hier Ihre eigenen Werte eintragen", "Hier eure eigenen Werte eintragen"],
  ["Bitte entscheiden Sie heute", "Bitte entscheidet heute"],
  ["Wie oft nutzen Sie KI im Beruf?", "Wie oft nutzt ihr KI im Beruf?"],
  ["Die echten Namen setzen Sie danach", "Die echten Namen setzt ihr danach"],
  ["Jetzt Sie", "Jetzt ihr"],
  ["Was probieren Sie morgen aus?", "Was probiert ihr morgen aus?"],
  ["Erzählen Sie von einem echten Auftrag. Holen Sie vorher", "Erzählt von einem echten Auftrag. Holt vorher"],
  ["Beschreiben Sie den Ausgangspunkt", "Beschreibt den Ausgangspunkt"],
  ["Nennen Sie eine Szene", "Nennt eine Szene"],
  ["Lassen Sie ihn nicht weg", "Lasst ihn nicht weg"],
  ["Kennen Sie das auch?", "Kennt ihr das auch?"],
  ["Erzählen Sie uns, wo es bei Ihnen hakt", "Erzählt uns, wo es bei euch hakt"],
  ["Woran denken Sie bei Veränderung?", "Woran denkt ihr bei Veränderung?"],
  ["Fangen Sie klein an. Aber fangen Sie an.", "Fangt klein an. Aber fangt an."],
  ["Ich freue mich auf Ihre Fragen", "Ich freue mich auf eure Fragen"],
  ["Schön, dass Sie da sind", "Schön, dass ihr da seid"],
  ["Ihre ersten Wochen bei uns", "Eure ersten Wochen bei uns"],
  ["Wer Ihnen weiterhilft", "Wer euch weiterhilft"],
  ["Ihre Patenschaft", "Eure Patenschaft"],
  ["Ihr frischer Blick hilft uns", "Euer frischer Blick hilft uns"],
  ["Tragen Sie hier Ihre Regel ein", "Tragt hier eure Regel ein"],
  ["Nennen Sie den Ort und die Person", "Nennt den Ort und die Person"],
  ["Schreiben Sie Nummer und Uhrzeit dazu", "Schreibt Nummer und Uhrzeit dazu"],
  ["Beschreiben Sie Ihre Vereinbarung", "Beschreibt eure Vereinbarung"],
];

export const informalPairs: readonly (readonly [string, string])[] = INFORMAL;
export const informal = (text: string) =>
  INFORMAL.reduce((said, [formal, relaxed]) => said.replaceAll(formal, relaxed), text);
