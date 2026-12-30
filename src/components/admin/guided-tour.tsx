"use client";

import { useAdminLanguage } from "./admin-language";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft } from "lucide-react";
import type { AdminView } from "./admin-app";
import { preloadWorkspaceArea } from "./workspace-areas";
import type { GuideTourStep } from "@/lib/help-guides";

type EditorArea = "preview" | "outline" | "properties";
type SettingsArea = "design" | "navigation" | "email" | "app";
type TourStep = {
  /** Stable name; a visual guide on the Help page can start the tour here ("Im CMS zeigen"). */
  id: GuideTourStep | "app";
  view: AdminView;
  title: string;
  text: string;
  hint: string;
  selectors: string[];
  editor?: EditorArea;
  settings?: SettingsArea;
  audience?: "owner" | "staff";
  navigation?: true;
};
type Rect = { left: number; top: number; width: number; height: number };
type Viewport = { width: number; height: number };

export { guidedTourStorageKey, browserTourComplete, markBrowserTourComplete } from "./tour-progress";

const appStep = {
  title: "Das CMS als App öffnen.",
  text: "Legen Sie die Verwaltung auf den Startbildschirm oder ins Dock. Benachrichtigungen schalten Sie hier für dieses Gerät ein.",
  hint: "Den Rundgang starten Sie jederzeit neu, in der Hilfe oder oben links unter dem Namen der Website.",
  selectors: [".cms-workspace-app-settings [data-workspace-app-install]", ".cms-workspace-app-settings"],
};

/** Thirty seconds: choose a page, then three gestures (tap, change, publish). Everything else lives in contextual hints and Help. */
const tourSteps: TourStep[] = [
  {
    id: "pages",
    view: "pages",
    title: "Wählen Sie die Seite, die Sie ändern möchten.",
    text: "Unter „Website“ liegen alle Seiten so, wie sie aussehen. Ein Klick öffnet die Seite zum Bearbeiten.",
    hint: "Schneller geht es mit der Zeile „Was möchten Sie ändern?“: Schreiben Sie, was Sie suchen.",
    selectors: [".cms-page-overview [data-page-overview-home]", ".cms-page-overview"],
  },
  {
    id: "tap",
    view: "editor",
    editor: "preview",
    title: "Tippen Sie auf das, was Sie ändern möchten.",
    text: "Hier sehen Sie Ihre Website so, wie Besucher sie sehen. Ein Tipp auf eine Überschrift, einen Text oder ein Bild wählt es aus.",
    hint: "Zwischen zwei Abschnitten fügt „Abschnitt einfügen“ etwas Neues ein.",
    selectors: ['[data-tour="editor-page"]', '[data-tour="editor"]'],
  },
  {
    id: "change",
    view: "editor",
    editor: "preview",
    title: "Ändern Sie es direkt.",
    text: "Schreiben Sie direkt in den Text. Bilder, Links und Farben stehen daneben, auf dem Handy darunter.",
    hint: "Jeder Schritt lässt sich mit „Rückgängig“ oder ⌘/Strg + Z zurücknehmen.",
    selectors: ['[data-tour="editor-panel"]', '[data-tour="editor-page"]'],
  },
  {
    id: "publish",
    view: "editor",
    editor: "preview",
    audience: "owner",
    title: "Veröffentlichen, wenn alles passt.",
    text: "Der Knopf zählt mit, was noch nicht online ist. Vorher sehen Sie jede Änderung noch einmal auf Ihrer Seite, erst danach sehen sie Ihre Besucher.",
    hint: "Unter „Verlauf“ holen Sie eine frühere Fassung zurück.",
    selectors: ['[data-tour="editor-actions"]', '[data-tour="editor"]'],
  },
  {
    id: "publish",
    view: "editor",
    editor: "preview",
    audience: "staff",
    title: "Speichern, wenn alles passt.",
    text: "Gespeichertes bleibt im Entwurf. Online stellt es die Inhaberin oder der Inhaber.",
    hint: "Jeder Schritt lässt sich mit „Rückgängig“ zurücknehmen.",
    selectors: ['[data-tour="editor-actions"]', '[data-tour="editor"]'],
  },
  { ...appStep, id: "app", view: "account", audience: "staff" },
];

/** Steps a visual guide may start the tour at (tests check every guide against them). */
export const tourStepIds: readonly string[] = tourSteps.map(step => step.id);

export type ContextualHelpTopic = {
  view: AdminView;
  area: string;
  title: string;
  text: string;
  hint: string;
  terms: string;
};

/** Former tour stops for optional areas. The Help page lists the ones the current account can open. */
export const contextualHelp: ContextualHelpTopic[] = [
  {
    view: "appointments",
    area: "Termine",
    title: "Zeitfenster freigeben.",
    terms: "termine buchung erstgespräch zeitfenster kalender",
    text: "Wählen Sie Datum, Uhrzeit und Dauer. Im selben Bereich sehen Sie Buchungen, Umbuchungen und Absagen.",
    hint: "Mit eingerichtetem E-Mail-Versand erhalten beide Seiten eine Bestätigung. Gästen steht ein persönlicher Terminlink zur Verfügung.",
  },
  {
    view: "commerce",
    area: "Shop",
    title: "Produkte und Bestellungen verwalten.",
    terms: "shop produkte bestellungen kasse zahlung",
    text: "Im Shop finden Sie die Produktdaten und eingegangenen Bestellungen für Ihren Zugang.",
    hint: "Unter Einrichtung finden Sie den Zahlungsstatus und die Vorschau für den Bestellablauf.",
  },
  {
    view: "documents",
    area: "Vorlagen",
    title: "Rechnungen und Bestellmails gestalten.",
    terms: "vorlagen rechnung beleg pdf bestellmail erstattung logo absender templates invoice receipt",
    text: "Unter Vorlagen pflegen Sie Logo, Farben und Absenderdaten für Belege und E-Mails. Die PDF-Vorschau zeigt Bestätigung und Erstattung so, wie Ihre Kundschaft sie erhält.",
    hint: "Für den Versand richten Sie den E-Mail-Versand in den Einstellungen ein.",
  },
  {
    view: "presentations",
    area: "Präsentationen",
    title: "Präsentationen im Markenlook.",
    terms: "präsentation folien vortrag pitch keynote powerpoint pptx pdf präsentieren teilen kommentare ki mcp",
    text: "Starten Sie mit der Startfolge, einem Folienskript, einer PowerPoint-Datei oder „Mit KI erstellen“. Farben, Schriften und Logo kommen aus dem Design; mehrere Personen arbeiten gleichzeitig daran.",
    hint: "„Herunterladen“ erzeugt PDF, PowerPoint, eine Offline-Datei oder das Folienskript. „Teilen“ erstellt ablaufende Links zum Ansehen oder Mitbearbeiten.",
  },
  {
    view: "flyers",
    area: "Design Studio",
    title: "Social Posts, Videos, Flyer und Plakate gestalten.",
    terms:
      "design studio canva flyer falzflyer aushang plakat postkarte gutschein einladung druck pdf vorlage social post story reel video musik instagram tiktok linkedin youtube präsentation",
    text: "Wählen Sie ein Format aus dem Katalog und eine Vorlage oder starten Sie leer. Name, Kontaktdaten, Öffnungszeiten, Logo, Farben und Schriften kommen aus Ihrer Website, Bilder aus der Medienbibliothek.",
    hint: "„Exportieren“ erzeugt PNG, JPG, SVG, PDF oder ein Video (MP4/WebM). Die Druckprüfung achtet auf Ränder, Bildschärfe und QR-Codes.",
  },
  {
    view: "club",
    area: "Vereinsverwaltung",
    title: "Den Verein organisieren.",
    terms: "verein teams mitglieder training spiele einladungen",
    text: "In der Vereinsverwaltung pflegen Sie Teams und Profile, verschicken Einladungen und verwalten Trainings, Rückmeldungen und Spielergebnisse.",
    hint: "Über diesen Menüpunkt öffnen Sie den geschützten Vereinsbereich.",
  },
  {
    view: "coach",
    area: "Coach Studio",
    title: "Trainings und Spielzüge erklären.",
    terms: "coach taktik spielzug training animation",
    text: "Stellen Sie Spieler auf den Platz und zeichnen Sie Laufwege und Pässe mit dem Stift. Daraus wird von selbst ein Ablauf, den Sie abspielen und mit Ihrem Team teilen.",
    hint: "Geteilt wird per Link oder QR-Code, als PDF oder als Datei, die auch ohne Internet spielt.",
  },
  {
    view: "settings",
    area: "App & Benachrichtigungen",
    title: "Das CMS als App öffnen.",
    terms: "app installieren startbildschirm dock push benachrichtigungen",
    text: "Fügen Sie den Arbeitsbereich zum Startbildschirm oder Dock hinzu. Verfügbare Browser-Benachrichtigungen können Sie unter „Einstellungen → App & Benachrichtigungen“ für dieses Gerät einschalten.",
    hint: "Die Installationsschritte hängen von Browser und Gerät ab.",
  },
];

function visibleElement(selectors: string[]) {
  for (const selector of selectors) {
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 2 && rect.height > 2 && window.getComputedStyle(element).visibility !== "hidden") return element;
    }
  }
  return null;
}

/** Keep the opening inside both the viewport and any scrolling editor panes. */
function visibleRect(element: HTMLElement, viewport: Viewport): Rect | null {
  const measured = element.getBoundingClientRect();
  let left = Math.max(8, measured.left - 6);
  let top = Math.max(8, measured.top - 6);
  let right = Math.min(viewport.width - 8, measured.right + 6);
  let bottom = Math.min(viewport.height - 8, measured.bottom + 6);
  let ancestor = element.parentElement;
  while (ancestor && ancestor !== document.body) {
    const style = window.getComputedStyle(ancestor);
    const bounds = ancestor.getBoundingClientRect();
    if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
      left = Math.max(left, bounds.left);
      right = Math.min(right, bounds.right);
    }
    if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
      top = Math.max(top, bounds.top);
      bottom = Math.min(bottom, bounds.bottom);
    }
    ancestor = ancestor.parentElement;
  }
  return right - left > 2 && bottom - top > 2 ? { left, top, width: right - left, height: bottom - top } : null;
}

/** The words of the first heading in a place, not the whole line it stands in. */
function headingRect(target: HTMLElement): Rect | null {
  const heading = target.querySelector("h1, h2");
  if (!heading) return null;
  const words = document.createRange();
  words.selectNodeContents(heading);
  const { left, top, width, height } = words.getBoundingClientRect();
  return width > 2 && height > 2 ? { left, top, width, height } : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** Beside the place it explains. Around a whole page there is no room: then a corner that leaves its `heading` free. */
export function cardPosition(
  target: Rect | null,
  viewport: Viewport,
  card: { width: number; height: number },
  heading: Rect | null = null,
) {
  const margin = viewport.width < 600 ? 12 : 20;
  const gap = 18;
  const maxLeft = viewport.width - card.width - margin;
  const maxTop = viewport.height - card.height - margin;
  if (!target)
    return {
      left: clamp((viewport.width - card.width) / 2, margin, maxLeft),
      top: clamp((viewport.height - card.height) / 2, margin, maxTop),
    };
  const centerX = target.left + target.width / 2;
  const centerY = target.top + target.height / 2;
  const candidates: { left: number; top: number; corner?: true }[] = [
    { left: target.left + target.width + gap, top: centerY - card.height / 2 },
    { left: target.left - card.width - gap, top: centerY - card.height / 2 },
    { left: centerX - card.width / 2, top: target.top + target.height + gap },
    { left: centerX - card.width / 2, top: target.top - card.height - gap },
    { left: margin, top: maxTop, corner: true },
    { left: maxLeft, top: maxTop, corner: true },
    { left: margin, top: margin, corner: true },
    { left: maxLeft, top: margin, corner: true },
  ];
  return candidates
    .map(candidate => {
      const left = clamp(candidate.left, margin, maxLeft);
      const top = clamp(candidate.top, margin, maxTop);
      const covered = (place: Rect) =>
        Math.max(0, Math.min(left + card.width, place.left + place.width) - Math.max(left, place.left)) *
        Math.max(0, Math.min(top + card.height, place.top + place.height) - Math.max(top, place.top));
      return {
        left,
        top,
        score:
          covered(target) * 100 +
          (heading ? covered(heading) * 1000 : 0) +
          (candidate.corner ? 1000 : 0) +
          Math.abs(left - candidate.left) +
          Math.abs(top - candidate.top),
      };
    })
    .sort((a, b) => a.score - b.score)[0];
}

function sameRect(first: Rect | null, second: Rect | null) {
  return (
    first === second ||
    Boolean(
      first &&
      second &&
      Math.abs(first.left - second.left) < 0.5 &&
      Math.abs(first.top - second.top) < 0.5 &&
      Math.abs(first.width - second.width) < 0.5 &&
      Math.abs(first.height - second.height) < 0.5,
    )
  );
}

/** How long a step waits for its place, in milliseconds. */
const patience = 3000;
/** A light on an empty sheet explains nothing: the page, or the picture of it, has to be drawn first. */
function drawn(target: HTMLElement, viewport: Viewport) {
  // The whole area only stands in for a place that does not come.
  if (target.matches('[data-tour="editor"], .cms-page-overview')) return false;
  if (!target.childElementCount || target.querySelector("[data-area-loading]")) return false;
  if (target.dataset.tour === "editor-page" && !target.querySelector("[data-section-id]")) return false;
  const waiting = (element: Element) =>
    element instanceof HTMLImageElement ? !element.complete : element.getAttribute("data-state") === "waiting";
  return ![...target.querySelectorAll("img, [data-miniature]")].some(
    element => waiting(element) && visibleRect(element as HTMLElement, viewport),
  );
}

function restoreFocus(opener: HTMLElement | null) {
  const target =
    opener?.isConnected && !opener.closest("[inert]")
      ? opener
      : document.querySelector<HTMLElement>("#cms-main h1, #cms-main h2, #cms-main");
  if (!target || target.closest("[inert]")) return;
  const previousTabIndex = target.getAttribute("tabindex");
  if (previousTabIndex === null) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  if (previousTabIndex === null)
    target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
}

/**
 * `startAt` begins at a later step (from "Im CMS zeigen" of a visual guide), else at the first. The tour is attached to
 * the document, above everything else, so it is handed the colours of the workspace (`scheme`, `style`).
 */
export function GuidedTour({
  availableViews,
  owner,
  onNavigate,
  onClose,
  startAt,
  scheme,
  style: colours,
}: {
  availableViews: readonly AdminView[];
  owner: boolean;
  onNavigate: (view: AdminView) => void;
  onClose: () => void;
  startAt?: GuideTourStep;
  scheme: "auto" | "light" | "dark";
  style: CSSProperties;
}) {
  const { t: adminText } = useAdminLanguage();
  const [mounted, setMounted] = useState(false);
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      tourSteps
        .filter(
          item =>
            availableViews.includes(item.view) && (!item.audience || item.audience === (owner ? "owner" : "staff")),
        )
        .findIndex(item => item.id === startAt),
    ),
  );
  const [spotlight, setSpotlight] = useState<Rect | null>(null);
  const [heading, setHeading] = useState<Rect | null>(null);
  const [missing, setMissing] = useState(false);
  const [viewport, setViewport] = useState<Viewport>({ width: 1024, height: 768 });
  const [cardSize, setCardSize] = useState({ width: 360, height: 340 });
  const cardRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const alive = useRef(false);
  const closing = useRef(false);
  const focusInstall = useRef(false);
  const callbacks = useRef({ onNavigate, onClose });
  const id = useId().replace(/:/g, "");
  const steps = tourSteps.filter(
    item => availableViews.includes(item.view) && (!item.audience || item.audience === (owner ? "owner" : "staff")),
  );
  const stepIndex = Math.min(index, steps.length - 1);
  const step = steps[stepIndex];
  // Areas load when they are opened (workspace-areas.tsx). The next step's area is fetched while this step is read.
  const nextView = steps[stepIndex + 1]?.view;
  useEffect(() => {
    if (nextView) preloadWorkspaceArea(nextView);
  }, [nextView]);

  useEffect(() => {
    callbacks.current = { onNavigate, onClose };
  }, [onNavigate, onClose]);
  const finishTour = useCallback(() => {
    if (!closing.current) {
      closing.current = true;
      callbacks.current.onClose();
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    openerRef.current =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    setMounted(true);
    return () => {
      alive.current = false;
      const app = document.querySelector<HTMLElement>(".cms-app");
      if (app) {
        delete app.dataset.tourEditor;
        delete app.dataset.tourSettings;
        delete app.dataset.tourNavigation;
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (alive.current) return;
          const install = focusInstall.current
            ? document.querySelector<HTMLElement>(".cms-workspace-app-settings [data-workspace-app-install]")
            : null;
          restoreFocus(install?.querySelector<HTMLElement>("button:not([disabled])") ?? install ?? openerRef.current);
        }),
      );
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const focusFrame = requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finishTour();
        return;
      }
      // The editor's global shortcuts must not save or undo content during an explanation.
      if ((event.ctrlKey || event.metaKey) && ["s", "z", "y"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key !== "Tab") return;
      const card = cardRef.current;
      if (!card) return;
      const focusable = Array.from(
        card.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], [tabindex='0']"),
      ).filter(element => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) {
        event.preventDefault();
        card.focus();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || !focusable.includes(document.activeElement as HTMLElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !card.contains(document.activeElement) ||
          document.activeElement === headingRef.current)
      ) {
        event.preventDefault();
        first.focus();
      }
    }
    function keepFocus(event: FocusEvent) {
      if (event.target instanceof Node && !cardRef.current?.contains(event.target))
        headingRef.current?.focus({ preventScroll: true });
    }
    function keepBackgroundStill(event: WheelEvent | TouchEvent) {
      if (event.target instanceof Node && !cardRef.current?.contains(event.target)) event.preventDefault();
    }
    document.addEventListener("keydown", keydown, true);
    document.addEventListener("focusin", keepFocus, true);
    document.addEventListener("wheel", keepBackgroundStill, { passive: false, capture: true });
    document.addEventListener("touchmove", keepBackgroundStill, { passive: false, capture: true });
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", keydown, true);
      document.removeEventListener("focusin", keepFocus, true);
      document.removeEventListener("wheel", keepBackgroundStill, true);
      document.removeEventListener("touchmove", keepBackgroundStill, true);
    };
  }, [mounted, stepIndex, finishTour]);

  useEffect(() => {
    if (!mounted || !step) return;
    const current = step;
    const app = document.querySelector<HTMLElement>(".cms-app");
    let frame = 0;
    let closed = false;
    let target: HTMLElement | null = null;
    let watchedRoot: Element | null = null;
    let scrolled: HTMLElement | null = null;
    let initialDispatch = false;
    const started = performance.now();
    const resizeObserver = new ResizeObserver(schedule);
    setSpotlight(null);
    setHeading(null);
    setMissing(false);
    if (current.navigation) {
      if (app) app.dataset.tourNavigation = current.view;
    } else {
      callbacks.current.onNavigate(current.view);
    }

    function selectArea() {
      if (current.editor) {
        if (app) app.dataset.tourEditor = current.editor;
        window.dispatchEvent(new CustomEvent<EditorArea>("hp:tour-editor", { detail: current.editor }));
      }
      if (current.settings) {
        if (app) app.dataset.tourSettings = current.settings;
        window.dispatchEvent(new CustomEvent<SettingsArea>("hp:tour-settings", { detail: current.settings }));
      }
    }
    function schedule() {
      if (!closed && !frame) frame = requestAnimationFrame(measure);
    }
    function measure() {
      frame = 0;
      if (closed) return;
      const nextViewport = { width: window.innerWidth, height: window.visualViewport?.height || window.innerHeight };
      setViewport(previous =>
        previous.width === nextViewport.width && previous.height === nextViewport.height ? previous : nextViewport,
      );
      const root = document.querySelector(
        current.view === "editor"
          ? '[data-tour="editor"]'
          : current.view === "settings"
            ? ".cms-settings-page"
            : `#cms-main`,
      );
      if (!initialDispatch || root !== watchedRoot) {
        selectArea();
        initialDispatch = true;
        watchedRoot = root;
      }
      const waited = performance.now() - started;
      let lit: Rect | null = null;
      const found = visibleElement(current.selectors);
      if (found !== target) {
        if (target) resizeObserver.unobserve(target);
        target = found;
        if (target) resizeObserver.observe(target);
      }
      if (target) {
        if (scrolled !== target) {
          scrolled = target;
          const bounds = target.getBoundingClientRect();
          if (
            bounds.top < 12 ||
            bounds.left < 12 ||
            bounds.bottom > nextViewport.height - 12 ||
            bounds.right > nextViewport.width - 12
          )
            target.scrollIntoView({
              block: bounds.height > nextViewport.height - 24 ? "start" : "nearest",
              inline: "nearest",
              behavior: "instant",
            });
        }
        const rect = visibleRect(target, nextViewport);
        if (rect && (waited > patience || drawn(target, nextViewport))) lit = rect;
        setMissing(!rect && waited > patience);
      } else setMissing(waited > patience);
      setSpotlight(previous => (sameRect(previous, lit) ? previous : lit));
      const words = lit && target ? headingRect(target) : null;
      setHeading(previous => (sameRect(previous, words) ? previous : words));
      const card = cardRef.current;
      if (card) {
        const bounds = card.getBoundingClientRect();
        setCardSize(previous =>
          Math.abs(previous.width - bounds.width) < 0.5 && Math.abs(previous.height - bounds.height) < 0.5
            ? previous
            : { width: bounds.width, height: bounds.height },
        );
      }
      // The area, its page and the pictures on it arrive after the first animation frame.
      if (!lit && waited <= patience) schedule();
    }
    const mutationObserver = new MutationObserver(schedule);
    if (app)
      mutationObserver.observe(app, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "hidden", "aria-hidden"],
      });
    if (cardRef.current) resizeObserver.observe(cardRef.current);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    schedule();
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      if (app && current.navigation) delete app.dataset.tourNavigation;
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [mounted, step]);

  if (!mounted || !step) return null;
  const position = cardPosition(spotlight, viewport, cardSize, heading);
  const place = {
    left: position.left,
    top: position.top,
    "--cms-tour-max-height": `${Math.max(100, viewport.height - 24)}px`,
  } as CSSProperties;
  const last = stepIndex === steps.length - 1;

  return createPortal(
    <div
      className="cms-root cms-app--glass cms-guided-tour"
      data-guided-tour="true"
      data-scheme={scheme}
      style={colours}
    >
      {/* One element casts the shade and leaves the opening: it glides from place to place. */}
      <div
        className="cms-tour-spotlight"
        data-open={Boolean(spotlight)}
        aria-hidden="true"
        style={
          spotlight
            ? { left: spotlight.left, top: spotlight.top, width: spotlight.width, height: spotlight.height }
            : { left: viewport.width / 2, top: viewport.height / 2, width: 0, height: 0 }
        }
      />
      <section
        ref={cardRef}
        className="cms-tour-card"
        style={place}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        tabIndex={-1}
      >
        <div className="cms-tour-copy" key={stepIndex}>
          <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1}>
            {adminText(step.title)}
          </h2>
          <div id={`${id}-description`}>
            <p>{adminText(step.text)}</p>
            <p className="cms-tour-hint">
              {missing
                ? adminText("Diese Stelle ist gerade nicht zu sehen. Mit „Weiter“ geht es trotzdem weiter.")
                : adminText(step.hint)}
            </p>
          </div>
        </div>
        <footer className="cms-tour-controls">
          <p className="cms-tour-progress" aria-live="polite" aria-atomic="true">
            <span className="cms-visually-hidden">
              {adminText("Schritt")} {stepIndex + 1} {adminText("von")} {steps.length}
            </span>
            {steps.map((item, position) => (
              <i key={item.id} data-done={position <= stepIndex} aria-hidden="true" />
            ))}
          </p>
          {stepIndex > 0 && (
            <button
              type="button"
              className="cms-icon-button cms-tour-back"
              aria-label={adminText("Zurück")}
              title={adminText("Zurück")}
              onClick={() => setIndex(previous => Math.max(0, previous - 1))}
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
          )}
          {!last && (
            <button type="button" className="cms-button cms-button--quiet cms-tour-skip" onClick={finishTour}>
              {adminText("Überspringen")}
            </button>
          )}
          <button
            type="button"
            className="cms-button cms-button--primary cms-tour-next"
            onClick={() => {
              if (!last) {
                setIndex(previous => Math.min(steps.length - 1, previous + 1));
                return;
              }
              focusInstall.current = true;
              finishTour();
            }}
          >
            {last ? adminText("Fertig") : adminText("Weiter")}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
