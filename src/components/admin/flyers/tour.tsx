"use client";

// Geführte Tour durch den Editor (beim ersten Öffnen automatisch, danach über „Mehr“) und die Zeile in der Ecke der
// Arbeitsfläche mit dem Handgriff, der zur Auswahl passt.

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { X } from "lucide-react";
import type { FlyerElement } from "@/lib/flyers/schema";
import { useFlyerText } from "./i18n";
import css from "./tour.module.css";

const DONE_KEY = "design-studio:tour-done";
/** Startet die Tour von überall (z. B. aus dem Eigenschaften-Bereich oder der Hilfe). */
export const startTour = () => window.dispatchEvent(new Event("studio:tour"));

interface Step {
  /** CSS-Selektor des Bereichs; ohne oder unsichtbar → Karte in der Mitte. */
  target?: string;
  title: string;
  text: string;
}

const STEPS: Step[] = [
  {
    title: "Ihr Werkraum",
    text: "In einer Minute zeigen wir Ihnen die wichtigsten Stellen. Mit Esc brechen Sie jederzeit ab. Die Tour finden Sie später oben rechts unter „Mehr“.",
  },
  {
    target: '[data-tour="insert"]',
    title: "Etwas einfügen",
    text: "Links kommen neue Elemente auf die Seite: Text, Bild, Formen, Grafiken, Symbole, ein QR-Code und Ihr Logo.",
  },
  {
    target: "[data-flyer-paper]",
    title: "Direkt auf der Seite arbeiten",
    text: "Klicken Sie ein Element an, um es zu verschieben, zu vergrößern oder zu drehen. Ein Doppelklick auf einen Text öffnet ihn zum Schreiben. Pinke Linien zeigen, wenn etwas genau ausgerichtet ist.",
  },
  {
    target: "[data-room-bar]",
    title: "Oben steht, was gerade zählt",
    text: "Die Leiste wechselt mit der Auswahl: bei Text Schrift, Größe und Farbe, bei Bildern der Ausschnitt. Ist nichts ausgewählt, stehen dort Format, Hintergrund und Stil. Der Regler öffnet alle Einstellungen.",
  },
  {
    target: '[data-action="style"]',
    title: "Stil: ein Klick, neue Farben",
    text: "Färbt das ganze Design in Ihren Markenfarben oder einer Palette um und tauscht die Schriften. Alles lässt sich zurücknehmen.",
  },
  {
    target: '[data-tour="pages"]',
    title: "Seiten",
    text: "Unten liegen alle Seiten. Ein Klick öffnet sie. Gefaltete Formate zeigen Außen- und Innenseite so, wie sie gedruckt werden.",
  },
  {
    target: '[data-action="export"]',
    title: "Herunterladen",
    text: "PNG oder JPG für Social Media, PDF für den Druck. Gespeichert wird von selbst.",
  },
];

function visibleRect(selector?: string): DOMRect | null {
  if (!selector) return null;
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) return null;
  const rect = node.getBoundingClientRect();
  return rect.width > 4 && rect.height > 4 ? rect : null;
}

export function EditorTour() {
  const { t } = useFlyerText();
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const start = () => setStep(0);
    window.addEventListener("studio:tour", start);
    let timer = 0;
    try {
      if (!localStorage.getItem(DONE_KEY)) timer = window.setTimeout(start, 900);
    } catch {
      /* privater Modus: keine automatische Tour */
    }
    return () => {
      window.removeEventListener("studio:tour", start);
      window.clearTimeout(timer);
    };
  }, []);

  const finish = useCallback(() => {
    setStep(null);
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      /* egal */
    }
  }, []);

  const current = step === null ? null : STEPS[step];
  useLayoutEffect(() => {
    if (!current) return;
    const measure = () => setRect(visibleRect(current.target));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [current]);

  useEffect(() => {
    if (step === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      else if (event.key === "ArrowRight" || event.key === "Enter")
        setStep(value => (value === null || value >= STEPS.length - 1 ? value : value + 1));
      else if (event.key === "ArrowLeft") setStep(value => (value ? value - 1 : value));
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [step, finish]);

  if (step === null || !current) return null;
  const last = step === STEPS.length - 1;
  // Karte neben das Ziel legen: darunter, wenn Platz ist, sonst darüber; bei großen Flächen in die Mitte.
  const card = 340;
  let style: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const big = rect.height > window.innerHeight * 0.5;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - card / 2), window.innerWidth - card - 12);
    if (big) {
      const side = rect.left > window.innerWidth / 2 ? rect.left - card - 16 : rect.right + 16;
      style = {
        left: Math.min(Math.max(12, side), window.innerWidth - card - 12),
        top: Math.max(12, rect.top + 40),
      };
      if (rect.width > window.innerWidth * 0.4) style = { left, top: rect.top + rect.height / 2 - 90 };
    } else if (rect.bottom + 220 < window.innerHeight) style = { left, top: rect.bottom + 12 };
    else style = { left, top: Math.max(12, rect.top - 212) };
  }

  return (
    <div
      className={css.layer}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
    >
      {rect ? (
        <div
          className={css.spot}
          style={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }}
        />
      ) : (
        <div className={css.dim} />
      )}
      <div className={css.card} style={{ ...style, width: card }}>
        <p className={css.count}>
          {step + 1} / {STEPS.length}
        </p>
        <h2 id="tour-title">{t(current.title)}</h2>
        <p id="tour-text">{t(current.text)}</p>
        <div className={css.actions}>
          <button type="button" className={css.skip} onClick={finish}>
            {last ? t("Schließen") : t("Tour beenden")}
          </button>
          <span className={css.grow} />
          {step > 0 && (
            <button type="button" className={css.back} onClick={() => setStep(step - 1)}>
              {t("Zurück")}
            </button>
          )}
          <button type="button" className={css.next} autoFocus onClick={() => (last ? finish() : setStep(step + 1))}>
            {last ? t("Los geht's") : t("Weiter")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** One quiet line in the corner of the floor: the handiest thing to know about the selection. Can be switched off. */
export function TipLine({ selected, editing, mod }: { selected: FlyerElement[]; editing: boolean; mod: string }) {
  const { t } = useFlyerText();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem("design-studio:tips-off") === "1";
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  const single = selected.length === 1 ? selected[0] : null;
  const tip = editing
    ? t("Wörter markieren und oben gestalten. Esc beendet das Schreiben.")
    : selected.length > 1
      ? t("Mit ⇧ und Klick nehmen Sie Elemente dazu oder heraus.")
      : single?.type === "text"
        ? t("Doppelklick oder Enter zum Schreiben.")
        : single?.type === "image"
          ? t("Doppelklick oder Enter wählt den Ausschnitt.")
          : single
            ? t("Pfeiltasten verschieben genau, {keys} verdoppelt.", { keys: `${mod}+D` })
            : t("Bilder können Sie einfach auf die Seite ziehen.");
  return (
    <p className={css.tip}>
      <span>{tip}</span>
      <button
        type="button"
        aria-label={t("Tipps ausblenden")}
        title={t("Tipps ausblenden")}
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem("design-studio:tips-off", "1");
          } catch {
            /* egal */
          }
        }}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </p>
  );
}
