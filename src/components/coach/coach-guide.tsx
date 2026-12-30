"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import { addMovement } from "@/lib/coach/draw";
import { makeCoachPlay, type CoachPlay } from "@/lib/coach/model";
import { coachTemplates } from "@/lib/coach/presets";
import { coachSports, type CoachSport } from "@/lib/coach/sports";
import { CoachPhases } from "./coach-phases";
import { CoachPicture } from "./coach-picture";
import { CoachDialog, coachText } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";
import views from "./views.module.css";

/** Two small examples on the field of the sport: a line-up, and the same one with a run and a pass drawn into it. */
function examples(sport: CoachSport, locale: CoachLocale): [CoachPlay, CoachPlay] {
  const { pitches } = coachSports[sport];
  const [x, y] = [430, 330];
  const setUp: CoachPlay = {
    ...makeCoachPlay(locale, sport),
    pitch: pitches.includes("half") ? "half" : pitches[0],
    frames: [
      {
        id: "set-up",
        title: "1",
        notes: "",
        seconds: 1.8,
        hold: 0.5,
        items: [
          { id: "a", kind: "attack", x, y, label: "8" },
          { id: "b", kind: "attack", x: x + 130, y: y - 150, label: "11" },
          { id: "c", kind: "defence", x: x + 210, y: y + 20, label: "4" },
          { id: "ball", kind: "ball", x: x + 14, y: y + 12, label: "" },
        ],
      },
    ],
  };
  const ids = (route: string) => ({ route, phase: "next" });
  const title = (number: number) => String(number);
  const ran = addMovement(
    setUp,
    0,
    "b",
    { kind: "run", end: { x: x + 320, y: y - 110 }, curve: -34 },
    ids("run"),
    title,
  );
  const passed = addMovement(
    ran,
    0,
    "ball",
    { kind: "pass", end: { x: x + 320, y: y - 96 }, curve: 0 },
    ids("pass"),
    title,
  );
  return [
    setUp,
    { ...passed, frames: passed.frames.map((frame, index) => (index ? { ...frame, seconds: 1, hold: 1.1 } : frame)) },
  ];
}

/** How the studio is used: four short chapters, each with a picture that does what it says, and the keys. */
export function CoachGuide({
  locale,
  close,
  sport = "rugby",
}: {
  locale: CoachLocale;
  close: () => void;
  sport?: CoachSport;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const [setUp, drawn] = useMemo(() => examples(sport, locale), [locale, sport]);
  const template = useMemo(() => coachTemplates(locale, sport)[0], [locale, sport]);
  const chapter = (title: string, text: string, picture: ReactNode) => (
    <section>
      {picture}
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </section>
  );
  const keys: [string[], string][] = [
    [["V"], t("Hand: bewegen und auswählen", "Hand: move and select")],
    [["L"], t("Stift: Wege und Pässe zeichnen", "Pen: draw runs and passes")],
    [["A", "G", "B"], t("Spieler, Gegner, Ball", "Player, rival, ball")],
    [["Z", "T"], t("Zone, Text", "Zone, text")],
    [["←", "→"], t("zum nächsten Element, in der Hand: bewegen", "to the next element, in hand: move it")],
    [["Enter"], t("aufnehmen und absetzen", "pick up and place")],
    [["Entf"], t("entfernen", "remove")],
    [["Leertaste"], t("abspielen und anhalten", "play and pause")],
    [["Bild ↑", "Bild ↓"], t("Phase wechseln", "change phase")],
    [["+", "−"], t("näher heran, weiter weg", "closer, further away")],
    [["Strg Z"], t("rückgängig", "undo")],
    [["Strg S"], t("sichern", "save")],
    [["F"], t("Vollbild", "full screen")],
  ];
  const english: Record<string, string> = {
    Entf: "Delete",
    Leertaste: "Space",
    "Bild ↑": "Page ↑",
    "Bild ↓": "Page ↓",
    "Strg Z": "Ctrl Z",
    "Strg S": "Ctrl S",
  };
  return (
    <CoachDialog
      locale={locale}
      title={t("So zeichnest du eine Taktik", "How to draw a play")}
      close={close}
      className={views.guide}
    >
      <div className={views.chapters}>
        {chapter(
          t("Aufstellen", "Line up"),
          t(
            "Wähl „Spieler“ und tippe auf den Platz. Jeder Tipp setzt die nächste Nummer, ziehen verschiebt.",
            "Choose “Player” and tap the field. Every tap places the next number, dragging moves it.",
          ),
          <CoachPicture play={setUp} eager />,
        )}
        {chapter(
          t("Zeichnen", "Draw"),
          t(
            "Nimm den Stift und zieh von einem Spieler aus los: Das wird sein Laufweg. Vom Ball aus wird es ein Pass. Danach läuft es einmal vor.",
            "Take the pen and draw from a player: that becomes his run. From the ball it becomes a pass. Then it runs once.",
          ),
          <CoachPicture play={drawn} running eager />,
        )}
        {chapter(
          t("Weiterdenken", "Think ahead"),
          t(
            "Nach jedem Weg steht die nächste Phase schon bereit. Zieh die Bilder im Filmstreifen, um sie zu ordnen, und tippe auf die Sekunden, um das Tempo zu ändern.",
            "After every movement the next phase is ready. Drag the pictures in the strip to sort them, and tap the seconds to change the pace.",
          ),
          <div className={views.guideFilm}>
            <CoachPhases play={template} current={0} select={() => {}} size={104} />
          </div>,
        )}
        {chapter(
          t("Zeigen", "Show"),
          t(
            "Verschick einen Link oder den QR-Code, druck die Phasen als PDF oder nimm die Datei mit, die auch ohne Internet spielt.",
            "Send a link or the QR code, print the phases as a PDF or take the file that plays without internet.",
          ),
          <CoachPicture play={template} running eager />,
        )}
      </div>
      <section className={views.keys} aria-labelledby="coach-keys">
        <h3 id="coach-keys">{t("Mit der Tastatur", "With the keyboard")}</h3>
        <dl>
          {keys.map(([names, text]) => (
            <div key={text}>
              <dt>
                {names.map(name => (
                  <kbd key={name}>{locale === "en" ? (english[name] ?? name) : name}</kbd>
                ))}
              </dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </CoachDialog>
  );
}
