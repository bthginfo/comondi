// Talks people give most often, written out with real sentences: one can present them as they are and exchange what is
// different at home. The first one is also the start deck of every new presentation (store.ts); the others are created as
// a deck script. Shared by the server and the overview of the CMS, which draws their slides on its shelf.

import { informal, type DeckAddress } from "./start-deck-address";
import { START_DECK_TEXTS } from "./start-deck-texts";

export const START_DECK_IDS = [
  "project",
  "company",
  "offer",
  "workshop",
  "kickoff",
  "status",
  "strategy",
  "training",
  "retro",
  "casestudy",
  "keynote",
  "team",
] as const;
export type StartDeckId = (typeof START_DECK_IDS)[number];
type Lang = "de" | "en";

/**
 * The start deck: a short example with real sentences (someone proposes a new website), one thought per slide, with
 * speaker notes. Design, light stage and pictures come with dressDeck (deck-pictures.ts).
 */
export function startDeck(title: string, lang: Lang): string {
  const t = (german: string, english: string) => (lang === "de" ? german : english);
  return `---
title: ${title}
lang: ${lang}
---
layout: title
title: ${title}
subtitle: ${t("Warum wir unsere Website jetzt erneuern und was sich für Kundinnen und Kunden ändert.", "Why we are renewing our website now and what changes for our customers.")}
notes: ${t("Schön, dass Sie da sind. In zwanzig Minuten wissen Sie, was wir vorhaben und was wir heute entscheiden.", "Good to have you here. In twenty minutes you will know what we are planning and what we decide today.")}

---
layout: agenda
title: ${t("Darum geht es heute", "What today is about")}
items:
  - title: ${t("Ausgangslage", "Where we are")}
    text: ${t("Was Menschen heute auf unserer Website suchen", "What people look for on our website today")}
  - title: ${t("Unser Vorschlag", "Our proposal")}
    text: ${t("Weniger Seiten, dafür klare Antworten", "Fewer pages, clear answers")}
  - title: ${t("Der Weg dorthin", "The way there")}
    text: ${t("Vier Schritte bis zum Start", "Four steps to launch")}
notes: ${t("Wir schauen zuerst auf heute, dann auf unseren Vorschlag und zum Schluss auf die Schritte bis zum Start.", "We look at today first, then at our proposal and finally at the steps to launch.")}

---
layout: statement
title: ${t("Wer uns besucht, soll nach einer Minute wissen, was wir tun.", "After one minute, every visitor should know what we do.")}
notes: ${t("An diesem Satz messen wir jede Seite, jeden Text und jedes Bild.", "This sentence is how we measure every page, every text and every picture.")}

---
layout: compare
title: ${t("Was sich ändert", "What changes")}
left: ${t("Heute", "Today")}
leftitems:
  - ${t("Viele Seiten, die sich ähneln", "Many pages that look alike")}
  - ${t("Texte aus unserer Sicht", "Texts from our point of view")}
  - ${t("Änderungen dauern Tage", "Changes take days")}
right: ${t("Künftig", "From now on")}
rightitems:
  - ${t("Eine Seite je Frage", "One page per question")}
  - ${t("Texte aus Sicht der Besucher", "Texts from the visitor's point of view")}
  - ${t("Änderungen macht das Team selbst", "The team makes changes itself")}
notes: ${t("Links steht, was uns heute bremst. Rechts steht, woran wir merken, dass es besser geworden ist.", "On the left is what slows us down today. On the right is how we notice that it got better.")}

---
layout: process
title: ${t("So kommen wir dorthin", "How we get there")}
items:
  - title: ${t("Zuhören", "Listen")}
    text: ${t("Wir sprechen mit fünf Kundinnen und Kunden.", "We talk to five customers.")}
  - title: ${t("Entwerfen", "Design")}
    text: ${t("Zwei Richtungen zur Wahl, früh zum Ausprobieren.", "Two directions to choose from, ready to try early.")}
  - title: ${t("Umsetzen", "Build")}
    text: ${t("Jede Woche ein Stand, den alle sehen.", "One version a week that everyone sees.")}
  - title: ${t("Starten", "Launch")}
    text: ${t("Wir gehen online und bessern nach.", "We go live and keep improving.")}
notes: ${t("Wir beginnen mit Gesprächen, nicht mit Entwürfen. Nach jedem Schritt sehen wir uns gemeinsam an, was entstanden ist.", "We start with conversations, not with drafts. After every step we look at the result together.")}

---
layout: stats
items:
  - value: 3
    label: ${t("Entscheidungen brauchen wir heute.", "decisions we need today.")}
    text: ${t("Ziel der Website, Ansprechperson im Haus und Termin für den Start.", "The goal of the website, one contact person and the launch date.")}
notes: ${t("Mit diesen drei Antworten können wir morgen anfangen.", "With these three answers we can start tomorrow.")}

---
layout: closing
title: ${t("Fragen?", "Questions?")}
subtitle: ${t("Danach legen wir den nächsten Termin fest.", "After that we set the date of our next meeting.")}
notes: ${t("Fragen gern jetzt. Den nächsten Termin legen wir gleich gemeinsam fest.", "Please ask now. We will set the date of the next meeting together.")}
`;
}

/** A deck script names its look in the head block: the light stage of the design "Leinwand". */
const head = (title: string, lang: Lang) => `---
title: ${title}
lang: ${lang}
design: canvas
mode: light
---
`;

function companyDeck(title: string, lang: Lang): string {
  const t = (german: string, english: string) => (lang === "de" ? german : english);
  return `${head(title, lang)}layout: title
title: ${title}
subtitle: ${t("Wer wir sind, was wir tun und wie Sie mit uns anfangen.", "Who we are, what we do and how to get started with us.")}
notes: ${t("Guten Tag und danke für die Einladung. Ich zeige Ihnen in zehn Minuten, wie wir arbeiten.", "Good morning and thank you for the invitation. In ten minutes I will show you how we work.")}

---
layout: statement
title: ${t("Gute Arbeit erkennt man daran, dass hinterher niemand mehr daran denken muss.", "You recognise good work because nobody has to think about it afterwards.")}
notes: ${t("Das ist der Satz, an dem wir uns messen.", "That is the sentence we measure ourselves by.")}

---
layout: agenda
title: ${t("Was wir für Sie tun", "What we do for you")}
items:
  - title: ${t("Beraten", "Advise")}
    text: ${t("Wir hören zu und sagen offen, was geht", "We listen and say openly what is possible")}
  - title: ${t("Umsetzen", "Carry out")}
    text: ${t("Ein festes Team vom ersten Tag bis zur Übergabe", "One team from the first day to the handover")}
  - title: ${t("Betreuen", "Look after")}
    text: ${t("Auch danach bleibt eine Person für Sie da", "One person stays there for you afterwards")}
notes: ${t("Die meisten beginnen mit der Beratung. Alles Weitere entscheiden Sie danach.", "Most people start with advice. You decide everything else after that.")}

---
layout: process
title: ${t("So läuft ein Auftrag ab", "How a job runs")}
items:
  - title: ${t("Anfrage", "Enquiry")}
    text: ${t("Sie schreiben uns, worum es geht.", "You tell us what it is about.")}
  - title: ${t("Termin", "Visit")}
    text: ${t("Wir sehen uns alles vor Ort an.", "We look at everything on site.")}
  - title: ${t("Angebot", "Quote")}
    text: ${t("Sie wissen vorher, was es kostet.", "You know what it costs in advance.")}
  - title: ${t("Umsetzung", "Work")}
    text: ${t("Wir fangen zum vereinbarten Tag an.", "We start on the agreed day.")}
notes: ${t("Zwischen Anfrage und Angebot liegt immer ein Gespräch. Raten möchten wir nicht.", "There is always a conversation between enquiry and quote. We do not want to guess.")}

---
layout: compare
title: ${t("Was Sie erwarten dürfen", "What you can expect")}
left: ${t("Das brauchen wir", "What we need")}
leftitems:
  - ${t("Eine Ansprechperson bei Ihnen", "One contact person on your side")}
  - ${t("Zugang zum Ort oder zu den Unterlagen", "Access to the site or the documents")}
  - ${t("Eine Stunde für den ersten Termin", "One hour for the first meeting")}
right: ${t("Das bekommen Sie", "What you get")}
rightitems:
  - ${t("Einen festen Preis", "A fixed price")}
  - ${t("Einen Termin, der hält", "A date that holds")}
  - ${t("Eine Übergabe, die jeder versteht", "A handover everyone understands")}
notes: ${t("Links ist Ihr Anteil, rechts unserer. Mehr braucht es nicht.", "Your part is on the left, ours on the right. It takes no more than that.")}

---
layout: stats
items:
  - value: 1
    label: ${t("Ansprechperson für alles.", "contact person for everything.")}
    text: ${t("Vom ersten Anruf bis zur letzten Rechnung sprechen Sie mit derselben Person.", "From the first call to the last invoice you talk to the same person.")}
notes: ${t("Stellen Sie sich an dieser Stelle selbst vor.", "Introduce yourself at this point.")}

---
layout: closing
title: ${t("Lernen wir uns kennen?", "Shall we meet?")}
subtitle: ${t("Ein Anruf genügt, dann finden wir einen Termin.", "One call is enough, then we find a date.")}
notes: ${t("Nennen Sie jetzt Ihre Nummer und lassen Sie die Folie stehen, solange noch Fragen kommen.", "Give your number now and leave this slide up while there are questions.")}
`;
}

function offerDeck(title: string, lang: Lang): string {
  const t = (german: string, english: string) => (lang === "de" ? german : english);
  return `${head(title, lang)}layout: title
title: ${title}
subtitle: ${t("Was wir vorschlagen, was dazugehört und wann wir anfangen.", "What we propose, what is included and when we start.")}
notes: ${t("Danke für Ihre Zeit. Am Ende möchte ich mit Ihnen einen der beiden Wege wählen.", "Thank you for your time. At the end I would like to choose one of the two ways with you.")}

---
layout: statement
title: ${t("Sie wollen weniger Aufwand, nicht mehr Technik.", "You want less effort, not more technology.")}
notes: ${t("So haben wir Ihr Anliegen im ersten Gespräch verstanden. Stimmt das noch?", "This is how we understood you in our first conversation. Is it still true?")}

---
layout: agenda
title: ${t("Das schlagen wir vor", "What we propose")}
items:
  - title: ${t("Bestandsaufnahme", "Review")}
    text: ${t("Wir sehen uns an, was heute gut läuft und was Zeit kostet", "We look at what works well today and what costs time")}
  - title: ${t("Umsetzung", "Work")}
    text: ${t("Wir ändern nur, was Ihnen wirklich hilft", "We change only what really helps you")}
  - title: ${t("Einführung", "Introduction")}
    text: ${t("Ihr Team probiert alles aus, bevor es losgeht", "Your team tries everything before the start")}
notes: ${t("Jeder Schritt endet mit einem Ergebnis, das Sie behalten.", "Every step ends with a result you keep.")}

---
layout: compare
title: ${t("Zwei Wege, ein Ziel", "Two ways, one goal")}
left: ${t("Kompakt", "Compact")}
leftitems:
  - ${t("Bestandsaufnahme", "Review")}
  - ${t("Die drei größten Punkte zuerst", "The three biggest points first")}
  - ${t("Übergabe mit Anleitung", "Handover with a guide")}
right: ${t("Komplett", "Complete")}
rightitems:
  - ${t("Alle Punkte aus einer Hand", "All points from one source")}
  - ${t("Schulung für Ihr Team", "Training for your team")}
  - ${t("Eine feste Ansprechperson danach", "One contact person afterwards")}
notes: ${t("Nennen Sie hier Ihre beiden Preise. Rechts steht der Weg, den wir selbst wählen würden.", "Name your two prices here. On the right is the way we would choose ourselves.")}

---
layout: process
title: ${t("Wann es losgeht", "When it starts")}
items:
  - title: ${t("Zusage", "Go-ahead")}
    text: ${t("Ein Satz per Mail genügt.", "One sentence by email is enough.")}
  - title: ${t("Vorbereitung", "Preparation")}
    text: ${t("Wir klären Termine und Zugänge.", "We sort out dates and access.")}
  - title: ${t("Start", "Start")}
    text: ${t("Am vereinbarten Tag sind wir da.", "We are there on the agreed day.")}
notes: ${t("Nennen Sie hier den frühesten Termin, den Sie halten können.", "Name the earliest date you can keep.")}

---
layout: checklist
title: ${t("Das brauchen wir von Ihnen", "What we need from you")}
items:
  - title: ${t("Eine Ansprechperson", "One contact person")}
    text: ${t("Wer entscheidet, wenn etwas unklar ist?", "Who decides when something is unclear?")}
    state: next
  - title: ${t("Zugänge und Unterlagen", "Access and documents")}
    text: ${t("Wir schicken Ihnen eine kurze Liste", "We will send you a short list")}
    state: next
  - title: ${t("Einen Termin zum Start", "A date for the start")}
    text: ${t("Am liebsten gleich heute", "Preferably today")}
    state: next
notes: ${t("Diese drei Punkte sind alles, was zwischen heute und dem Start steht.", "These three points are all that stands between today and the start.")}

---
layout: closing
title: ${t("Passt das für Sie?", "Does this work for you?")}
subtitle: ${t("Wir haben Zeit für Ihre Fragen mitgebracht.", "We brought time for your questions.")}
notes: ${t("Jetzt zuhören. Der nächste Schritt ergibt sich aus den Fragen.", "Listen now. The next step follows from the questions.")}
`;
}

function workshopDeck(title: string, lang: Lang): string {
  const t = (german: string, english: string) => (lang === "de" ? german : english);
  return `${head(title, lang)}layout: title
title: ${title}
subtitle: ${t("Was wir heute gemeinsam entscheiden.", "What we decide together today.")}
notes: ${t("Schön, dass alle da sind. Handys bitte leise, Kaffee gern jederzeit.", "Good to have everyone here. Phones on silent please, coffee at any time.")}

---
layout: agenda
title: ${t("Unser Nachmittag", "Our afternoon")}
items:
  - title: ${t("Ankommen", "Arrive")}
    text: ${t("Wer ist da, was wünschen wir uns?", "Who is here, what do we hope for?")}
    tag: "14:00"
  - title: ${t("Sammeln", "Collect")}
    text: ${t("Jede Idee auf eine Karte", "Every idea on a card")}
    tag: "14:20"
  - title: ${t("Auswählen", "Choose")}
    text: ${t("Drei Punkte je Person", "Three points per person")}
    tag: "15:00"
  - title: ${t("Festlegen", "Decide")}
    text: ${t("Wer macht was bis wann?", "Who does what by when?")}
    tag: "16:00"
notes: ${t("Die Zeiten sind eng, aber zu schaffen. Ich sage jeweils fünf Minuten vorher Bescheid.", "The times are tight but doable. I will let you know five minutes in advance.")}

---
layout: statement
title: ${t("Heute zählt jede Idee, auch die unfertige.", "Every idea counts today, even the unfinished one.")}
notes: ${t("Bewertet wird erst beim Auswählen, bis dahin wird nur gesammelt.", "We judge only when we choose. Until then we just collect.")}

---
layout: areas
title: ${t("Vier Fragen für die Runde", "Four questions for the group")}
items:
  - title: ${t("Was läuft gut?", "What works well?")}
    text: ${t("Das behalten wir.", "We keep it.")}
  - title: ${t("Was kostet Zeit?", "What costs time?")}
    text: ${t("Das ändern wir.", "We change it.")}
  - title: ${t("Was fehlt uns?", "What is missing?")}
    text: ${t("Das probieren wir aus.", "We try it out.")}
  - title: ${t("Was kann weg?", "What can go?")}
    text: ${t("Damit hören wir auf.", "We stop doing it.")}
notes: ${t("Je Frage fünf Minuten für sich allein, dann zehn Minuten im Gespräch.", "Five minutes alone per question, then ten minutes of discussion.")}

---
layout: checklist
title: ${t("Das nehmen wir mit", "What we take with us")}
items:
  - title: ${t("Drei Dinge, die wir ändern", "Three things we change")}
    text: ${t("Mit Namen und Datum", "With names and dates")}
    state: next
  - title: ${t("Ein Versuch für die nächsten vier Wochen", "One trial for the next four weeks")}
    text: ${t("Klein genug, um morgen anzufangen", "Small enough to start tomorrow")}
    state: next
  - title: ${t("Der nächste Termin", "The next date")}
    text: ${t("Bevor alle aufstehen", "Before everyone gets up")}
    state: next
notes: ${t("Bitte erst aufstehen, wenn hinter jedem Punkt ein Name steht.", "Please stay seated until every point has a name.")}

---
layout: closing
title: ${t("Danke.", "Thank you.")}
subtitle: ${t("Das Protokoll kommt noch heute.", "The minutes will follow today.")}
notes: ${t("Schicken Sie das Protokoll wirklich noch am selben Tag.", "Really send the minutes on the same day.")}
`;
}

export interface StartDeck {
  id: StartDeckId;
  title: string;
  script: string;
}

/** One language out of a script written in two: in English each `field@en` replaces the field above it. */
function inLanguage(script: string, lang: Lang): string {
  const out: string[] = [];
  let block: { indent: number; keep: boolean } | null = null;
  for (const line of script.split("\n")) {
    const indent = line.length - line.trimStart().length;
    if (block) {
      // Lines of a block (`body: |`) or a list (`leftitems:`) belong to the field above them.
      if (line.trim() && indent > block.indent) {
        if (block.keep) out.push(line);
        continue;
      }
      block = null;
    }
    const field = /^(\s*(?:- )?)([a-z]+)@en:(.*)$/.exec(line);
    if (!field) {
      out.push(line);
      continue;
    }
    if (lang === "en") {
      // Takes the German field with its lines away and puts the English one in its place.
      const start = new RegExp(`^\\s*(?:- )?${field[2]}:`);
      const at = out.findLastIndex(entry => start.test(entry));
      const [, lead] = /^(\s*(?:- )?)/.exec(out[at])!;
      out.splice(at, out.length - at, `${lead}${field[2]}:${field[3]}`);
    }
    if (/^\s*\|?\s*$/.test(field[3])) block = { indent, keep: lang === "en" };
  }
  return out.join("\n");
}

/** Title and script of a deck; `site` is the name of the website for the company's own introduction. */
export function startDeckOf(
  id: StartDeckId,
  lang: Lang,
  site: string,
  heading = "",
  address: DeckAddress = "Sie",
): StartDeck {
  const deck = formalDeck(id, lang, site, heading);
  if (lang !== "de" || address !== "ihr") return deck;
  return { id, title: informal(deck.title), script: informal(deck.script) };
}

function formalDeck(id: StartDeckId, lang: Lang, site: string, heading: string): StartDeck {
  const t = (german: string, english: string) => (lang === "de" ? german : english);
  if (id in START_DECK_TEXTS) {
    const body = inLanguage(START_DECK_TEXTS[id as keyof typeof START_DECK_TEXTS], lang).replaceAll(
      "\n---\n",
      "\n\n---\n",
    );
    const own = /^title: (.+)$/m.exec(body)![1];
    // The title slide keeps its sentence; the name somebody gives the presentation stands in the head block.
    return { id, title: own, script: `${head(heading || own, lang)}${body}\n` };
  }
  // A name on one line without the characters that would end a value of the deck script.
  const name = site.replace(/\s+/g, " ").trim().slice(0, 80);
  const title = {
    project: t("Ein neuer Auftritt", "A new website"),
    company: name || t("Das sind wir", "This is us"),
    offer: t("Unser Angebot für Sie", "Our offer for you"),
    workshop: t("Ein Nachmittag, ein Ergebnis", "One afternoon, one result"),
  }[id as "project"];
  const write = { project: startDeck, company: companyDeck, offer: offerDeck, workshop: workshopDeck }[id as "project"];
  return { id, title, script: write(heading || title, lang) };
}
