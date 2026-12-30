// More talks for the shelf (start-decks.ts), written in both languages at once: `field@en:` below a field is its English
// text, `notes@en:` the English speaker notes. startDeckOf() takes one language out of it. Every sentence can be said as it
// is; nothing in here is a figure, a customer or a promise.

export const START_DECK_TEXTS = {
  kickoff: `layout: title
ground: 2
title: Wir fangen an
title@en: We are starting
subtitle: Worum es geht, wer dabei ist und was in den ersten Wochen passiert.
subtitle@en: What it is about, who is in and what happens in the first weeks.
notes: Willkommen zum Start. Nach dieser halben Stunde weiß jede Person, was sie als Erstes tut.
notes@en: Welcome to the start. After this half hour everyone knows what they do first.
---
layout: statement
title: Am Ende soll die Arbeit leichter von der Hand gehen als heute.
title@en: In the end, work should be easier than it is today.
notes: Dieser Satz ist unser Maßstab. Wenn wir uns uneinig sind, lesen wir ihn noch einmal vor.
notes@en: This sentence is our yardstick. Whenever we disagree, we read it aloud again.
---
layout: summit
title: Vier Etappen bis zum Ziel
title@en: Four stages to the goal
result: Das Neue ist Alltag
result@en: The new way is routine
current: 1
items:
  - title: Verstehen
    title@en: Understand
    text: Gespräche mit denen, die täglich damit arbeiten
    text@en: Conversations with those who work with it every day
  - title: Ausprobieren
    title@en: Try out
    text: Ein kleiner Versuch in einem Team
    text@en: A small trial in one team
  - title: Verbessern
    title@en: Improve
    text: Behalten, was geholfen hat
    text@en: Keep what helped
  - title: Verbreiten
    title@en: Spread
    text: Die anderen Teams kommen dazu
    text@en: The other teams join in
notes: Wir stehen ganz unten. Die nächste Etappe planen wir erst, wenn die vorige geschafft ist.
notes@en: We are at the very bottom. We plan the next stage only once the previous one is done.
---
layout: swimlane
title: Wer beginnt womit
title@en: Who starts with what
columns: Leitung | Projektteam | Fachbereich
columns@en: Management | Project team | Department
items:
  - title: Ziel festhalten
    title@en: Fix the goal
    lane: 1
  - title: Gespräche führen
    title@en: Hold interviews
    lane: 2
  - title: Alltag zeigen
    title@en: Show daily work
    lane: 3
  - title: Ergebnis ordnen
    title@en: Sort the findings
    lane: 2
  - title: Versuch freigeben
    title@en: Approve the trial
    lane: 1
notes: Jede Bahn hat eine Ansprechperson. Die Namen tragen wir jetzt gemeinsam ein.
notes@en: Every lane has a contact person. We add the names together now.
---
layout: textcols
title: So arbeiten wir zusammen
title@en: How we work together
items:
  - title: Kurz und regelmäßig
    title@en: Short and regular
    text: Jede Woche eine Viertelstunde, immer am selben Tag.
    text@en: A quarter of an hour every week, always on the same day.
  - title: Offen
    title@en: Open
    text: Schwierigkeiten kommen auf den Tisch, solange sie klein sind.
    text@en: Difficulties are put on the table while they are still small.
  - title: Schriftlich
    title@en: In writing
    text: Entscheidungen stehen an einem Ort, den alle kennen.
    text@en: Decisions are kept in one place that everyone knows.
notes: Fragen Sie in die Runde, ob etwas fehlt. Diese Regeln dürfen sich ändern.
notes@en: Ask the group whether something is missing. These rules may change.
---
layout: checklist
title: Bis zum nächsten Treffen
title@en: Until we meet again
items:
  - title: Gesprächstermine vereinbaren
    title@en: Arrange the interviews
    text: Projektteam
    text@en: Project team
    state: next
  - title: Zugänge einrichten
    title@en: Set up access
    text: IT
    state: next
  - title: Beispiele sammeln
    title@en: Collect examples
    text: Fachbereich
    text@en: Department
    state: next
notes: Drei Aufgaben reichen für den Anfang. Bitte jetzt je einen Namen und ein Datum dazuschreiben.
notes@en: Three tasks are enough to begin with. Please add a name and a date to each one now.
---
layout: closing
title: Auf geht es.
title@en: Here we go.
subtitle: Fragen gern sofort, sonst jederzeit.
subtitle@en: Questions now, or at any time.
notes: Noch einmal in die Runde schauen. Wer hat Bedenken, die er lieber jetzt als später nennt?
notes@en: Look around once more. Does anyone have doubts they would rather share now than later?`,
  status: `layout: title
ground: 3
title: Stand der Dinge
title@en: Where we stand
subtitle: Was fertig ist, was hakt und was wir heute von Ihnen brauchen.
subtitle@en: What is done, what is stuck and what we need from you today.
notes: Zehn Minuten Überblick, danach eine Entscheidung. Die Zahlen auf den Folien sind Beispieldaten.
notes@en: Ten minutes of overview, then one decision. The figures on the slides are sample data.
---
layout: gauge
title: Wir liegen im Plan
title@en: We are on schedule
source: Beispieldaten
source@en: Sample data
items:
  - label: Zeit
    label@en: Time
    value: 64
    text: Zwei Drittel sind vorbei
    text@en: Two thirds have passed
  - label: Umfang
    label@en: Scope
    value: 70
    text: Der Kern steht
    text@en: The core is in place
  - label: Budget
    value: 58
    text: Etwas Luft bleibt
    text@en: Some room is left
notes: Hier Ihre eigenen Werte eintragen. Ein Satz je Anzeige genügt.
notes@en: Put in your own values here. One sentence per dial is enough.
---
layout: kanban
title: Was gerade passiert
title@en: What is happening now
columns: Fertig | In Arbeit | Als Nächstes
columns@en: Done | In progress | Next
items:
  - title: Gespräche mit den Teams
    title@en: Interviews with the teams
    lane: 1
  - title: Erster Entwurf
    title@en: First draft
    lane: 1
  - title: Test im Alltag
    title@en: Test in daily work
    lane: 2
  - title: Anleitung schreiben
    title@en: Write the instructions
    lane: 2
  - title: Schulung
    title@en: Training
    lane: 3
notes: Die Karten lassen sich beim Vorführen verschieben. So wird aus dem Bericht ein Gespräch.
notes@en: The cards can be moved while presenting. That turns the report into a conversation.
---
layout: riskmap
title: Zwei Punkte behalten wir im Auge
title@en: Two points we keep an eye on
yaxis: Auswirkung
yaxis@en: Impact
xaxis: Wahrscheinlichkeit
xaxis@en: Likelihood
items:
  - title: Der Test dauert länger
    title@en: The test takes longer
    text: Wir fangen mit dem wichtigsten Teil an.
    text@en: We begin with the most important part.
    x: 4
    y: 3
  - title: Wissen liegt bei einer Person
    title@en: One person holds the knowledge
    text: Ab nächster Woche arbeiten wir zu zweit.
    text@en: From next week we work in pairs.
    x: 2
    y: 5
notes: Zu jedem Risiko gehört, was wir dagegen tun. Neue Punkte aus der Runde gleich dazuschreiben.
notes@en: Every risk comes with what we do about it. Add new points from the group right away.
---
layout: options
title: Diese Entscheidung brauchen wir heute
title@en: The decision we need today
highlight: 1
items:
  - title: Kleiner starten
    title@en: Start smaller
    text: Ein Team beginnt zum geplanten Termin.
    text@en: One team begins on the planned date.
    features: Früher Erfahrung sammeln | Weniger auf einmal
    features@en: Learn earlier | Less at once
  - title: Später starten
    title@en: Start later
    text: Alle Teams beginnen gemeinsam.
    text@en: All teams begin together.
    features: Ein Termin für alle | Länger warten
    features@en: One date for everyone | A longer wait
notes: Wir empfehlen den kleineren Start. Bitte entscheiden Sie heute, damit die Einladungen hinausgehen können.
notes@en: We recommend the smaller start. Please decide today so that the invitations can go out.
---
layout: closing
title: Welche Fragen sind offen?
title@en: Which questions are open?
subtitle: Der nächste Stand folgt in vier Wochen.
subtitle@en: The next update follows in four weeks.
notes: Die Entscheidung laut wiederholen und festhalten, bevor alle auseinandergehen.
notes@en: Repeat the decision out loud and write it down before everyone leaves.`,
  strategy: `layout: title
ground: 4
title: Wohin wir wollen
title@en: Where we want to go
subtitle: Drei Jahre, eine Richtung und der erste Schritt.
subtitle@en: Three years, one direction and the first step.
notes: Heute geht es um die Richtung. Die Einzelheiten folgen, wenn wir uns darin einig sind.
notes@en: Today is about the direction. The details follow once we agree on it.
---
layout: iceberg
title: Was wir sehen und was darunter liegt
title@en: What we see and what lies beneath
left: Sichtbar
left@en: Visible
leftitems:
  - Lange Wege
  - Volle Kalender
leftitems@en:
  - Long routes
  - Full calendars
right: Darunter
right@en: Beneath
rightitems:
  - Unklare Zuständigkeiten
  - Zu viele Ziele auf einmal
  - Angst vor Fehlern
rightitems@en:
  - Unclear responsibilities
  - Too many goals at once
  - Fear of mistakes
notes: Oben sind die Beschwerden, unten die Gründe. Unsere Strategie setzt unten an.
notes@en: The complaints are at the top, the reasons below. Our strategy starts below.
---
layout: bridge
title: Von heute nach morgen
title@en: From today to tomorrow
left: Heute
left@en: Today
right: Morgen
right@en: Tomorrow
items:
  - title: Ziele wählen
    title@en: Choose goals
  - title: Verantwortung klären
    title@en: Settle responsibility
  - title: Gemeinsam üben
    title@en: Practise together
notes: Drei Dinge tragen uns hinüber. Fehlt eines davon, kommen wir nicht an.
notes@en: Three things carry us across. If one is missing we will not arrive.
---
layout: horizons
title: Drei Wellen, die sich überlappen
title@en: Three waves that overlap
items:
  - title: Stärken
    title@en: Strengthen
    text: Was heute trägt, wird verlässlicher
    text@en: What carries us today becomes more reliable
  - title: Erweitern
    title@en: Extend
    text: Neue Angebote für die Menschen, die uns kennen
    text@en: New offers for people who know us
  - title: Erfinden
    title@en: Invent
    text: Platz für Ideen, die noch keinen Namen haben
    text@en: Room for ideas without a name yet
notes: Wir arbeiten an allen drei Wellen gleichzeitig, aber mit unterschiedlich viel Kraft.
notes@en: We work on all three waves at the same time, but with different amounts of energy.
---
layout: house
title: Das hält alles zusammen
title@en: What holds it all together
core: Einfach für alle, die mit uns arbeiten
core@en: Easy for everyone who works with us
result: Vertrauen
result@en: Trust
items:
  - title: Klar
    title@en: Clear
    text: Wenige Ziele, die jede Person kennt
    text@en: Few goals that everyone knows
  - title: Nah
    title@en: Close
    text: Entscheiden, wo die Arbeit geschieht
    text@en: Decide where the work is done
  - title: Neugierig
    title@en: Curious
    text: Ausprobieren und offen darüber reden
    text@en: Try things and talk about them openly
notes: Das Dach ist unser Versprechen, die Säulen sind unser Weg dorthin.
notes@en: The roof is our promise, the pillars are our way there.
---
layout: statement
title: Eine Strategie zeigt sich an dem, was wir ab jetzt weglassen.
title@en: A strategy shows in what we leave out from now on.
notes: Hier kurz schweigen. Danach fragen: Womit hören wir als Erstes auf?
notes@en: Pause here for a moment. Then ask: what do we stop doing first?
---
layout: closing
title: Gehen wir los?
title@en: Shall we go?
subtitle: Der erste Schritt passt in die nächsten vier Wochen.
subtitle@en: The first step fits into the next four weeks.
notes: Zustimmung einholen und den ersten Schritt mit Namen und Datum festhalten.
notes@en: Ask for approval and fix the first step with a name and a date.`,
  training: `layout: title
ground: 5
title: KI im Arbeitsalltag
title@en: AI at work
subtitle: Ausprobieren, verstehen, sicher einsetzen.
subtitle@en: Try it, understand it, use it safely.
notes: Heute wird mehr ausprobiert als zugehört. Bitte ein Gerät bereitlegen.
notes@en: Today is about trying more than listening. Please have a device at hand.
---
layout: poll
title: Wie oft nutzen Sie KI im Beruf?
title@en: How often do you use AI at work?
items:
  - title: Täglich
    title@en: Every day
    value: 0
  - title: Ab und zu
    title@en: Now and then
    value: 0
  - title: Noch nie
    title@en: Never so far
    value: 0
notes: Hände heben lassen und die Stimmen anklicken. Das Ergebnis bestimmt, wie schnell wir vorgehen.
notes@en: Ask for a show of hands and click the votes. The result decides how fast we go.
---
layout: myths
title: Was man hört und was stimmt
title@en: What you hear and what is true
left: Man hört
left@en: You hear
right: Es stimmt
right@en: What is true
items:
  - title: KI weiß alles.
    title@en: AI knows everything.
    text: Sie formuliert überzeugend, auch wenn sie irrt.
    text@en: It sounds convincing even when it is wrong.
  - title: Ein Satz genügt.
    title@en: One sentence is enough.
    text: Mit Zusammenhang werden Antworten brauchbar.
    text@en: Context makes the answers useful.
  - title: Alles darf hinein.
    title@en: You can enter anything.
    text: Persönliche und vertrauliche Daten bleiben draußen.
    text@en: Personal and confidential data stay out.
notes: Zu jeder Zeile eine eigene Erfahrung aus der Runde holen.
notes@en: Ask the group for an experience of their own for every line.
---
layout: equation
title: Vier Zutaten für eine gute Anfrage
title@en: Four ingredients for a good request
result: Brauchbar beim ersten Versuch
result@en: Useful on the first try
items:
  - icon: person
    title: Rolle
    title@en: Role
    text: Wer schreibt?
    text@en: Who is writing?
  - icon: chat
    title: Kontext
    title@en: Context
    text: Worum geht es?
    text@en: What is it about?
  - icon: target
    title: Aufgabe
    title@en: Task
    text: Was soll entstehen?
    text@en: What do you need?
  - icon: text
    title: Form
    text: Wie lang, wie knapp?
    text@en: How long, how short?
notes: Ein echtes Beispiel aus der Runde nehmen und die vier Zutaten gemeinsam ergänzen.
notes@en: Take a real example from the group and add the four ingredients together.
---
layout: quiz
title: Was gehört nicht in eine Anfrage?
title@en: What does not belong in a request?
result: Platzhalter reichen. Die echten Namen setzen Sie danach selbst ein.
result@en: Placeholders are enough. You put in the real names yourself afterwards.
items:
  - title: Das Ziel des Textes
    title@en: The goal of the text
  - title: Namen und Kundendaten
    title@en: Names and customer data
    state: richtig
  - title: Der gewünschte Ton
    title@en: The tone you want
  - title: Ein gutes Beispiel
    title@en: A good example
notes: Erst abstimmen lassen, dann auflösen. Danach kurz über die eigenen Regeln im Haus sprechen.
notes@en: Let the group vote first, then reveal. After that, talk briefly about your own house rules.
---
layout: timer
title: Jetzt Sie
title@en: Your turn
number: 15:00
items:
  - title: Zu zweit zusammensetzen
    title@en: Sit down in pairs
  - title: Eine Aufgabe von heute mit KI lösen
    title@en: Solve one of today's tasks with AI
  - title: Ergebnis kurz zeigen
    title@en: Show the result briefly
notes: Uhr starten und herumgehen. Nach der Zeit zeigen zwei Paare, was entstanden ist.
notes@en: Start the clock and walk around. When time is up, two pairs show what they made.
---
layout: closing
title: Was probieren Sie morgen aus?
title@en: What will you try tomorrow?
subtitle: Eine Sache genügt.
subtitle@en: One thing is enough.
notes: Jede Person nennt eine Aufgabe, bei der sie KI in dieser Woche ausprobiert.
notes@en: Everyone names one task for which they will try AI this week.`,
  retro: `layout: title
ground: 2
title: Ein Blick zurück
title@en: A look back
subtitle: Was gut war, was nicht und was wir ändern.
subtitle@en: What was good, what was not and what we change.
notes: Eine Stunde nur für uns. Was hier gesagt wird, bleibt im Raum.
notes@en: One hour just for us. What is said here stays in the room.
---
layout: scale
title: Wie geht es uns gerade?
title@en: How are we doing right now?
items:
  - from: Müde
    from@en: Tired
    to: Voller Energie
    to@en: Full of energy
    value: 50
  - from: Unklar
    from@en: Unclear
    to: Klar
    to@en: Clear
    value: 50
  - from: Allein
    from@en: Alone
    to: Gemeinsam
    to@en: Together
    value: 50
notes: Die Regler gemeinsam verschieben. Über große Unterschiede sprechen wir zuerst.
notes@en: Move the sliders together. We talk about big differences first.
---
layout: stickies
title: Was nehmen wir aus dieser Zeit mit?
title@en: What do we take from this time?
columns: Behalten | Ändern | Ausprobieren
columns@en: Keep | Change | Try
items:
  - title: Kurze Absprachen am Morgen
    title@en: Short check-ins in the morning
    lane: 1
  - title: Aufgaben, die liegen bleiben
    title@en: Tasks that are left lying around
    lane: 2
  - title: Einen Tag ohne Besprechungen
    title@en: A day without meetings
    lane: 3
notes: Fünf Minuten still schreiben, dann vorlesen. Neue Zettel lassen sich direkt auf der Folie anlegen.
notes@en: Five minutes of silent writing, then read aloud. New notes can be added right on the slide.
---
layout: fishbone
title: Woran lag es?
title@en: What was behind it?
core: Zu viel gleichzeitig
core@en: Too much at once
items:
  - title: Menschen
    title@en: People
    features: Urlaubszeit | Neue im Team
    features@en: Holidays | New in the team
  - title: Abläufe
    title@en: Processes
    features: Viele Freigaben
    features@en: Many approvals
  - title: Werkzeuge
    title@en: Tools
    features: Zwei Listen
    features@en: Two lists
  - title: Umfeld
    title@en: Surroundings
    features: Kurzfristige Wünsche
    features@en: Last-minute requests
notes: Nach Gründen fragen, bis niemand mehr eine Person nennt.
notes@en: Keep asking for reasons until nobody names a person any more.
---
layout: poll
title: Was ändern wir zuerst?
title@en: What do we change first?
items:
  - title: Eine Liste für alles
    title@en: One list for everything
    value: 0
  - title: Weniger Freigaben
    title@en: Fewer approvals
    value: 0
  - title: Ein Tag ohne Besprechungen
    title@en: A day without meetings
    value: 0
notes: Jede Person hat zwei Stimmen. Der Gewinner bekommt gleich einen Namen und ein Datum.
notes@en: Everyone has two votes. The winner gets a name and a date right away.
---
layout: closing
title: Danke für die Offenheit.
title@en: Thank you for being open.
subtitle: In vier Wochen sehen wir nach, ob es geholfen hat.
subtitle@en: In four weeks we check whether it helped.
notes: Zum Schluss sagt jede Person ein Wort, wie sie aus dem Raum geht.
notes@en: To finish, everyone says one word about how they leave the room.`,
  casestudy: `layout: title
ground: 6
title: Eine Geschichte aus unserer Arbeit
title@en: A story from our work
subtitle: Wie es anfing, was wir getan haben und was geblieben ist.
subtitle@en: How it began, what we did and what stayed.
notes: Erzählen Sie von einem echten Auftrag. Holen Sie vorher das Einverständnis der Beteiligten ein.
notes@en: Tell the story of a real job. Ask everyone involved for their consent first.
---
layout: text
title: So sah es am Anfang aus
title@en: What it looked like at the start
body: |
  Beschreiben Sie den Ausgangspunkt in zwei, drei Sätzen: Wer hat gefragt, und was sollte leichter werden?
  Nennen Sie eine Szene aus dem Alltag, die alle im Raum kennen.
body@en: |
  Describe the starting point in two or three sentences: who asked, and what should become easier?
  Name a scene from daily work that everyone in the room knows.
items:
  - value: Wer
    value@en: Who
    label: Branche und Größe des Teams
    label@en: Industry and size of the team
  - value: Was
    value@en: What
    label: Der Wunsch in einem Satz
    label@en: The wish in one sentence
notes: Zuerst die Menschen, dann die Aufgabe. So hört man gern zu.
notes@en: People first, then the task. That way everyone likes to listen.
---
layout: curve
title: Zwischendurch wurde es schwierig
title@en: It got difficult in between
yaxis: Stimmung
yaxis@en: Mood
xaxis: Zeit
xaxis@en: Time
items:
  - title: Auftakt
    title@en: Start
    y: 70
    text: Viel Neugier
    text@en: Lots of curiosity
  - title: Ernüchterung
    title@en: Reality
    y: 28
    text: Der Alltag kommt dazwischen
    text@en: Daily work gets in the way
  - title: Wendepunkt
    title@en: Turning point
    y: 48
    text: Der erste Erfolg im Kleinen
    text@en: The first small success
  - title: Alltag
    title@en: Routine
    y: 84
    text: Es läuft ohne uns
    text@en: It works without us
notes: Der Tiefpunkt macht die Geschichte glaubwürdig. Lassen Sie ihn nicht weg.
notes@en: The low point makes the story credible. Do not leave it out.
---
layout: reveal
title: Vorher und nachher
title@en: Before and after
items:
  - title: Vorher
    title@en: Before
    image: "Foto oder Bildschirm vom Anfang"
    image@en: "Photo or screen from the start"
  - title: Nachher
    title@en: After
    image: "Dieselbe Stelle heute"
    image@en: "The same place today"
notes: Zwei Bilder von derselben Stelle einsetzen und den Regler langsam ziehen.
notes@en: Put in two pictures of the same place and pull the slider slowly.
---
layout: textcols
title: Was daraus zu lernen ist
title@en: What can be learned from it
items:
  - title: Früh zeigen
    title@en: Show early
    text: Ein halbfertiges Beispiel hilft mehr als ein fertiger Plan.
    text@en: A half-finished example helps more than a finished plan.
  - title: Klein anfangen
    title@en: Start small
    text: Ein Team, ein Monat, eine Sache.
    text@en: One team, one month, one thing.
  - title: Übergeben
    title@en: Hand over
    text: Am Ende gehört es denen, die damit arbeiten.
    text@en: In the end it belongs to those who work with it.
notes: Drei Erkenntnisse, die auch für die Zuhörenden gelten.
notes@en: Three insights that also hold for the audience.
---
layout: closing
title: Kennen Sie das auch?
title@en: Does this sound familiar?
subtitle: Erzählen Sie uns, wo es bei Ihnen hakt.
subtitle@en: Tell us where things get stuck for you.
notes: Jetzt zuhören. Die beste Frage kommt meistens nach der ersten Pause.
notes@en: Now listen. The best question usually comes after the first pause.`,
  keynote: `layout: title
ground: 4
title: Was bleibt, wenn sich alles ändert?
title@en: What stays when everything changes?
notes: Langsam beginnen. Die Frage zweimal stellen und erst dann weiterklicken.
notes@en: Start slowly. Ask the question twice before you click on.
---
layout: bigtext
text: Neue Werkzeuge kommen jedes Jahr. **Gute Zusammenarbeit** lernt man nur miteinander.
text@en: New tools arrive every year. **Good teamwork** is only learned together.
notes: Hier ein Beispiel aus dem eigenen Alltag erzählen, höchstens zwei Minuten.
notes@en: Tell an example from your own daily life here, two minutes at most.
---
layout: words
title: Woran denken Sie bei Veränderung?
title@en: What comes to mind when you hear change?
items:
  - title: Neugier
    title@en: Curiosity
    value: 9
  - title: Unruhe
    title@en: Unrest
    value: 7
  - title: Chance
    value: 8
  - title: Arbeit
    title@en: Work
    value: 5
  - title: Mut
    title@en: Courage
    value: 6
  - title: Abschied
    title@en: Farewell
    value: 4
  - title: Aufbruch
    title@en: Departure
    value: 6
  - title: Zeit
    title@en: Time
    value: 3
notes: Wörter aus dem Publikum rufen lassen. Die Folie zeigt Beispiele, keine Umfrage.
notes@en: Let the audience call out words. The slide shows examples, not a survey.
---
layout: circles
title: Es beginnt bei einer Frage
title@en: It begins with a question
items:
  - title: Warum
    title@en: Why
    text: Wofür lohnt sich die Mühe?
    text@en: What makes the effort worthwhile?
  - title: Wie
    title@en: How
    text: Woran erkennt man uns dabei?
    text@en: How will people recognise us in it?
  - title: Was
    title@en: What
    text: Was tun wir morgen anders?
    text@en: What do we do differently tomorrow?
notes: Von innen nach außen erzählen. Die meisten Vorhaben beginnen außen und wundern sich.
notes@en: Tell it from the inside out. Most projects begin on the outside and then wonder why.
---
layout: statement
title: Fangen Sie klein an. Aber fangen Sie an.
title@en: Start small. But start.
notes: Das ist der Satz, den man morgen noch weiß. Danach drei Sekunden Stille.
notes@en: This is the sentence people still remember tomorrow. Three seconds of silence after it.
---
layout: closing
title: Danke.
title@en: Thank you.
subtitle: Ich freue mich auf Ihre Fragen.
subtitle@en: I look forward to your questions.
notes: Vorne stehen bleiben und warten. Die erste Frage braucht einen Moment.
notes@en: Stay at the front and wait. The first question takes a moment.`,
  team: `layout: title
ground: 3
title: Schön, dass Sie da sind
title@en: Good to have you here
subtitle: Ihre ersten Wochen bei uns.
subtitle@en: Your first weeks with us.
notes: Willkommen! Heute geht es nur ums Ankommen. Alles steht noch einmal in den Unterlagen.
notes@en: Welcome! Today is only about arriving. Everything is in your papers as well.
---
layout: people
title: Wer Ihnen weiterhilft
title@en: Who will help you
items:
  - name: Vorname Nachname
    name@en: First name Last name
    role: Ihre Patenschaft
    role@en: Your buddy
    text: Für alles, was man lieber leise fragt
    text@en: For everything you would rather ask quietly
  - name: Vorname Nachname
    name@en: First name Last name
    role: Teamleitung
    role@en: Team lead
    text: Für Aufgaben und Ziele
    text@en: For tasks and goals
  - name: Vorname Nachname
    name@en: First name Last name
    role: IT
    text: Für Geräte und Zugänge
    text@en: For devices and access
notes: Fotos und Namen einsetzen. Am schönsten ist es, wenn alle drei kurz hereinschauen.
notes@en: Put in photos and names. It is best if all three drop in for a moment.
---
layout: mindmap
title: Was hier zusammengehört
title@en: How things connect here
core: Unser Alltag
core@en: Our daily work
items:
  - title: Absprachen
    title@en: Check-ins
    features: Montagsrunde | Kurz am Morgen
    features@en: Monday round | Short in the morning
  - title: Orte
    title@en: Places
    features: Büro | Zu Hause
    features@en: Office | At home
  - title: Werkzeuge
    title@en: Tools
    features: Kalender | Gemeinsame Ablage
    features@en: Calendar | Shared files
  - title: Gewohnheiten
    title@en: Habits
    features: Gemeinsames Essen | Fragen erwünscht
    features@en: Lunch together | Questions welcome
notes: Zu jedem Ast ein Satz. Die Äste an das eigene Haus anpassen.
notes@en: One sentence for every branch. Adapt the branches to your own place.
---
layout: timeline
title: Die ersten vier Wochen
title@en: The first four weeks
items:
  - date: Woche 1
    date@en: Week 1
    title: Ankommen
    title@en: Arrive
    text: Menschen und Räume kennenlernen
    text@en: Meet people and see the rooms
  - date: Woche 2
    date@en: Week 2
    title: Zuschauen
    title@en: Watch
    text: Überall einmal dabeisitzen
    text@en: Sit in on everything once
  - date: Woche 3
    date@en: Week 3
    title: Mitmachen
    title@en: Join in
    text: Die erste eigene Aufgabe
    text@en: The first task of your own
  - date: Woche 4
    date@en: Week 4
    title: Sagen, was fehlt
    title@en: Say what is missing
    text: Ihr frischer Blick hilft uns
    text@en: Your fresh view helps us
notes: Niemand erwartet, dass am Ende der ersten Woche alles sitzt.
notes@en: Nobody expects everything to work by the end of the first week.
---
layout: qa
title: Fragen, die alle haben
title@en: Questions everyone has
items:
  - title: Wann beginnt der Tag?
    title@en: When does the day begin?
    text: Tragen Sie hier Ihre Regel ein.
    text@en: Put in your own rule here.
  - title: Wo finde ich Unterlagen?
    title@en: Where do I find documents?
    text: Nennen Sie den Ort und die Person.
    text@en: Name the place and the person.
  - title: Wem sage ich, wenn ich krank bin?
    title@en: Whom do I tell when I am ill?
    text: Schreiben Sie Nummer und Uhrzeit dazu.
    text@en: Add the number and the time.
  - title: Darf ich von zu Hause arbeiten?
    title@en: May I work from home?
    text: Beschreiben Sie Ihre Vereinbarung.
    text@en: Describe your agreement.
notes: Die Antworten vorher ausfüllen. Diese Folie wird am häufigsten noch einmal geöffnet.
notes@en: Fill in the answers beforehand. This is the slide people open again most often.
---
layout: closing
title: Willkommen im Team.
title@en: Welcome to the team.
subtitle: Und jetzt gibt es Kaffee.
subtitle@en: And now there is coffee.
notes: Gemeinsam aufstehen und den ersten Rundgang machen.
notes@en: Get up together and take the first tour.`,
} as const;
