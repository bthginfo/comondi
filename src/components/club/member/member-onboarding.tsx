"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { MemberLanguage } from "./member-shared";

export const memberTourStorageKey = "website-starter-member-tour-v1";

type TourView = "overview" | "calendar" | "teams" | "messages" | "news" | "tactics" | "profile" | "settings";
type TourStep = { view: TourView; title: [string, string]; description: [string, string] };

const stepsWithCoach: TourStep[] = [
  {
    view: "overview",
    title: ["Oben steht, was heute zählt", "The top shows what counts today"],
    description: [
      "Steht ein Training an, fragt die App, ob du kommst. Tippe auf „Dabei“ oder „Nicht dabei“. Bis zum Beginn kannst du es dir anders überlegen.",
      "When a training is coming up, the app asks if you’re coming. Tap “I’m in” or “I’m out”. You can change your mind until it starts.",
    ],
  },
  {
    view: "calendar",
    title: ["Alle Termine nach Wochen", "All dates, week by week"],
    description: [
      "Haken oder Kreuz reicht als Antwort. Ein Tipp auf den Termin zeigt Ort und Hinweise.",
      "A tick or a cross is all it takes to reply. Tap a date for its place and details.",
    ],
  },
  {
    view: "messages",
    title: ["Schreib deinem Verein", "Write to your club"],
    description: [
      "Hier stehen deine Gespräche. Ansagen an das Team oder den ganzen Verein erkennst du am Megafon.",
      "Your conversations live here. Announcements to the team or the whole club carry a megaphone.",
    ],
  },
  {
    view: "teams",
    title: ["Dein Team auf einem Blatt", "Your team on one sheet"],
    description: [
      "Rückennummern, Namen und Leitung. Ein Tipp auf einen Namen öffnet das Gespräch.",
      "Shirt numbers, names and staff. Tap a name to start a conversation.",
    ],
  },
  {
    view: "tactics",
    title: ["Spielzüge deines Trainers", "Plays from your coach"],
    description: [
      "Hier öffnest du die Spielzüge, die dein Trainer mit dir teilt.",
      "Open the plays your coach has shared with you here.",
    ],
  },
  {
    view: "profile",
    title: ["Dein Trikot", "Your shirt"],
    description: [
      "Rückennummer, Position und Foto änderst du selbst.",
      "You can change your number, position and photo yourself.",
    ],
  },
  {
    view: "settings",
    title: ["Aufs Handy damit", "Put it on your phone"],
    description: [
      "Leg den Mitgliederbereich auf deinen Startbildschirm und wähle, worüber du Mitteilungen bekommst.",
      "Add the member area to your home screen and choose what you want to be notified about.",
    ],
  },
];

const newsStep: TourStep = {
  view: "news",
  title: ["Neues aus dem Verein", "News from the club"],
  description: [
    "Was der Verein für dich und deine Teams veröffentlicht, steht hier.",
    "Everything the club publishes for you and your teams appears here.",
  ],
};
const stepsWithoutCoach = stepsWithCoach.map(step => (step.view === "tactics" ? newsStep : step));

export function memberTourSteps(coachStudio: boolean) {
  return coachStudio ? stepsWithCoach : stepsWithoutCoach;
}

/** The list a step speaks about. The other steps light up the stage. */
const lists: Partial<Record<TourView, string>> = {
  calendar: ".club-member-week",
  messages: "[data-member-tour-list]",
  teams: ".club-member-team-sheet",
  news: ".club-member-news > article",
  tactics: ".club-member-tactics",
  settings: "[data-workspace-app-install]",
};

type Area = { top: number; left: number; right: number; bottom: number };

/** What a step can light up: its list, as far as it is there, otherwise the stage. */
function litAreas(view: TourView): Area[] {
  const areas: Area[] = [];
  const selector = lists[view];
  const list = selector ? document.querySelector<HTMLElement>(selector) : null;
  if (list) {
    const air = 12;
    const { top, left, right, bottom } = list.getBoundingClientRect();
    const sheet = list.closest(".club-member-sheet")?.getBoundingClientRect();
    areas.push({
      top: Math.max(sheet?.top ?? top, top - air),
      left: Math.max(sheet?.left ?? left, left - air),
      right: Math.min(sheet?.right ?? right, right + air),
      bottom: Math.min(sheet?.bottom ?? bottom, bottom + air),
    });
  }
  const stage = document.querySelector<HTMLElement>('[data-member-tour-target="' + view + '"]');
  if (stage) {
    const { top, left, right, bottom } = stage.getBoundingClientRect();
    // The rounded edge of the paper lies inside the stage, the light ends above it.
    const corner = parseFloat(getComputedStyle(stage, "::after").height) || 0;
    areas.push({ top: top + 4, left: left + 4, right: right - 4, bottom: bottom - corner - 4 });
  }
  return areas;
}

type Placement = {
  spotlight?: { top: number; left: number; width: number; height: number };
  panel?: { top: number; left: number };
};

export function MemberOnboarding({
  index,
  steps,
  language,
  onStep,
  onSkip,
  onDone,
}: {
  index: number;
  steps: TourStep[];
  language: MemberLanguage;
  onStep: (index: number) => void;
  onSkip: () => void;
  onDone: () => void;
}) {
  const t = (de: string, en: string) => (language === "de" ? de : en);
  const step = steps[index];
  const final = index === steps.length - 1;
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [placement, setPlacement] = useState<Placement>({});

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = "hidden";
    next.current?.focus({ preventScroll: true });
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    let moved = false;
    function measure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const panel = card.current;
        if (!panel) return;
        const margin = 8;
        const narrow = innerWidth < 900;
        // On phones the card has its place at the bottom, so the light ends above it.
        const floor = narrow ? panel.getBoundingClientRect().top - 12 : innerHeight - margin;
        const areas = litAreas(step.view);
        const shows = (entry: Area) => Math.min(floor, entry.bottom) - Math.max(margin, entry.top) >= 60;
        if (areas.length > 1 && !moved && !shows(areas[0])) {
          // A list further down the page comes up once.
          moved = true;
          window.scrollBy({ top: areas[0].top - 24, behavior: "instant" });
          measure();
          return;
        }
        const area = areas.find(shows);
        if (!area) {
          setPlacement({});
          return;
        }
        const top = Math.max(margin, area.top);
        const left = Math.max(margin, area.left);
        const right = Math.min(innerWidth - margin, area.right);
        const bottom = Math.min(floor, area.bottom);
        const { offsetWidth: width, offsetHeight: height } = panel;
        const lowest = Math.max(margin, innerHeight - height - 24);
        setPlacement({
          spotlight: { top, left, width: right - left, height: bottom - top },
          // Below the light, next to it, or in the corner where the lines of a list end.
          panel: narrow
            ? undefined
            : bottom + 14 + height <= innerHeight - margin
              ? { top: bottom + 14, left: Math.max(margin, Math.min(left + 24, innerWidth - width - 24)) }
              : right + 14 + width <= innerWidth - margin
                ? { top: Math.min(top + 24, lowest), left: right + 14 }
                : { top: lowest, left: Math.max(margin, innerWidth - width - 40) },
        });
      });
    }
    // A list may still be loading when its step begins.
    const main = document.querySelector<HTMLElement>("#club-member-content");
    const observer = new ResizeObserver(measure);
    const content = new MutationObserver(measure);
    if (card.current) observer.observe(card.current);
    if (main) {
      observer.observe(main);
      content.observe(main, { childList: true, subtree: true });
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      content.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [language, step.view]);

  return (
    <dialog
      ref={dialog}
      className="club-member-tour"
      aria-labelledby={titleId}
      aria-describedby={titleId + "-description"}
      onCancel={event => {
        event.preventDefault();
        onSkip();
      }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" && index > 0) {
          event.preventDefault();
          onStep(index - 1);
        }
        if (event.key === "ArrowRight" && !final) {
          event.preventDefault();
          onStep(index + 1);
        }
      }}
    >
      {placement.spotlight ? (
        <div className="club-member-tour-spot" aria-hidden="true" style={placement.spotlight} />
      ) : (
        <div className="club-member-tour-shade" aria-hidden="true" />
      )}
      <div
        ref={card}
        className="club-member-tour-card"
        data-positioned={Boolean(placement.panel) || undefined}
        style={placement.panel}
      >
        <header className="club-member-tour-head">
          <span>{t(`${index + 1} von ${steps.length}`, `${index + 1} of ${steps.length}`)}</span>
          <button
            className="club-member-icon-button"
            type="button"
            onClick={onSkip}
            aria-label={t("Einführung schließen", "Close the tour")}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div aria-live="polite">
          <h2 id={titleId}>{t(...step.title)}</h2>
          <p id={titleId + "-description"}>{t(...step.description)}</p>
        </div>
        <footer className="club-member-tour-actions">
          {index > 0 && (
            <button className="club-member-button" type="button" onClick={() => onStep(index - 1)}>
              {t("Zurück", "Back")}
            </button>
          )}
          <button
            className="club-member-button club-member-button-primary"
            type="button"
            ref={next}
            onClick={final ? onDone : () => onStep(index + 1)}
          >
            {final ? t("Zu den Einstellungen", "Open settings") : t("Weiter", "Next")}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
