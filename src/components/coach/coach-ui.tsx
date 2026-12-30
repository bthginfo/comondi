"use client";

import { X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from "react";
import { useCloseRequest, useSheetGesture } from "@/components/admin/sheet-gesture";
import { legendArt, legendKinds, pieceArt } from "@/lib/coach/art";
import { coachKit, type CoachBrand } from "@/lib/coach/kit";
import type { CoachPiece, CoachPlay } from "@/lib/coach/model";
import { coachSports, localized, type CoachSport } from "@/lib/coach/sports";
import { coachGround, type CoachLook } from "@/lib/coach/surface";
import ui from "./ui.module.css";

export type CoachLocale = CoachPlay["locale"];
export type CoachKind = CoachPiece["kind"];

export function coachText(locale: CoachLocale, de: string, en: string) {
  return locale === "de" ? de : en;
}

/* ---------- The club on the board --------------------------------------------------------------------------------- */

const Brand = createContext<CoachBrand | undefined>(undefined);
/** The two colours of the website: shirts, painted areas and lettering follow them. */
export function CoachTheme({ brand, children }: { brand?: CoachBrand; children: ReactNode }) {
  return <Brand.Provider value={brand}>{children}</Brand.Provider>;
}
export const useCoachBrand = () => useContext(Brand);

/* ---------- Names ------------------------------------------------------------------------------------------------- */

export const categoryLabels = {
  attack: { de: "Angriff", en: "Attack" },
  defence: { de: "Verteidigung", en: "Defence" },
  "set-piece": { de: "Standards", en: "Set pieces" },
  drill: { de: "Training", en: "Drills" },
} satisfies Record<CoachPlay["category"], Record<CoachLocale, string>>;

export const pitchLabels = {
  full: { de: "Ganzes Feld", en: "Full pitch" },
  half: { de: "Halbfeld", en: "Half pitch" },
  "22": { de: "22-Meter-Zone", en: "22-metre area" },
  "penalty-area": { de: "Strafraum", en: "Penalty area" },
  zone: { de: "Angriffszone", en: "Attacking zone" },
  service: { de: "Aufschlagfeld", en: "Service court" },
  doubles: { de: "Doppelfeld", en: "Doubles court" },
  whiteboard: { de: "Leere Fläche", en: "Blank surface" },
} satisfies Record<CoachPlay["pitch"], Record<CoachLocale, string>>;

export const planFields = [
  { key: "objective", de: "Lernziel", en: "Coaching objective", limit: 240 },
  { key: "players", de: "Spielerzahl oder Gruppen", en: "Players or groups", limit: 240 },
  { key: "area", de: "Feldgröße", en: "Playing area", limit: 240 },
  { key: "equipment", de: "Material", en: "Equipment", limit: 240 },
  { key: "progression", de: "Steigerung", en: "Progression", limit: 600 },
] as const;

export const pieceLabels = {
  attack: { de: "Angreifer", en: "Attacker" },
  defence: { de: "Verteidiger", en: "Defender" },
  ball: { de: "Ball", en: "Ball" },
  cone: { de: "Hütchen", en: "Cone" },
  zone: { de: "Zone", en: "Zone" },
  label: { de: "Text", en: "Text" },
  run: { de: "Laufweg", en: "Run" },
  pass: { de: "Pass", en: "Pass" },
  kick: { de: "Kick", en: "Kick" },
  ruck: { de: "Ruck", en: "Ruck" },
  scrum: { de: "Gedränge", en: "Scrum" },
  lineout: { de: "Gasse", en: "Lineout" },
  ring: { de: "Kreiszone", en: "Circle zone" },
  line: { de: "Linie", en: "Line" },
  gate: { de: "Hütchentor", en: "Cone gate" },
  pad: { de: "Tacklepolster", en: "Tackle pad" },
  flag: { de: "Eckfahne", en: "Flag" },
  goal: { de: "Tor", en: "Goal" },
  mannequin: { de: "Trainingsdummy", en: "Training mannequin" },
  corner: { de: "Ecke", en: "Corner" },
  "free-kick": { de: "Freistoß", en: "Free kick" },
  penalty: { de: "Strafstoß", en: "Penalty" },
  bumper: { de: "Bandenpolster", en: "Bumper" },
  faceoff: { de: "Bully", en: "Face-off" },
  "power-play": { de: "Überzahl", en: "Power play" },
  basket: { de: "Korb", en: "Basket" },
  screen: { de: "Sperre", en: "Screen" },
  inbound: { de: "Einwurf", en: "Inbound" },
  "free-throw": { de: "Freiwurf", en: "Free throw" },
  net: { de: "Netz", en: "Net" },
  target: { de: "Zielfeld", en: "Target zone" },
  block: { de: "Block", en: "Block" },
  serve: { de: "Aufschlag", en: "Serve" },
  return: { de: "Rückschlag", en: "Return" },
  snap: { de: "Snap", en: "Snap" },
  "first-down": { de: "First Down", en: "First down" },
} satisfies Record<CoachKind, Record<CoachLocale, string>>;

/** The piece as it will stand on the field: the club's own shirt, the ball of the sport, a real cone. */
export function PieceArt({
  kind,
  sport,
  size = 30,
  piece,
}: {
  kind: CoachKind;
  sport: CoachSport;
  size?: number;
  piece?: CoachPiece;
}) {
  const brand = useCoachBrand();
  const art = useMemo(
    () => pieceArt(kind, { sport, kit: coachKit(brand, "#3c8746"), piece }),
    [brand, kind, piece, sport],
  );
  return (
    <svg
      className={ui.art}
      width={size}
      height={size}
      viewBox="-28 -28 56 56"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: art }}
    />
  );
}

export function isArrow(kind: CoachKind) {
  return kind === "run" || kind === "pass" || kind === "kick";
}

export function sportPieceLabel(kind: CoachKind, locale: CoachLocale, sport: CoachSport) {
  const config = coachSports[sport];
  if (kind === "run" || kind === "ball" || kind === "pass" || kind === "kick") return localized(config[kind], locale);
  if (kind === "penalty" && sport === "football") return coachText(locale, "Elfmeter", "Penalty kick");
  if (kind === "penalty" && sport === "handball") return coachText(locale, "Siebenmeter", "Seven-metre throw");
  if (kind === "penalty" && sport === "field-hockey") return coachText(locale, "Siebenmeter", "Penalty stroke");
  if (kind === "corner" && sport === "field-hockey") return coachText(locale, "Kurze Ecke", "Penalty corner");
  return pieceLabels[kind][locale];
}

export function pieceName(piece: CoachPiece, locale: CoachLocale, sport: CoachSport = "rugby") {
  const kind = sportPieceLabel(piece.kind, locale, sport);
  return piece.label ? kind + " " + piece.label : kind;
}

/* ---------- Controls ---------------------------------------------------------------------------------------------- */

type ActionProps = ComponentPropsWithRef<"button"> & {
  icon?: LucideIcon;
  /** `live` carries the website's accent: for the one step that hands something to other people. */
  variant?: "primary" | "secondary" | "ghost" | "danger" | "live";
};

export function Action({
  children,
  icon: Icon,
  variant = "secondary",
  className,
  type = "button",
  ...props
}: ActionProps) {
  return (
    <button type={type} className={[ui.button, ui[variant], className].filter(Boolean).join(" ")} {...props}>
      {Icon && <Icon size={17} strokeWidth={1.8} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function IconButton({
  icon: Icon,
  label,
  className,
  size = 19,
  ...props
}: ComponentPropsWithRef<"button"> & { icon: LucideIcon; label: string; size?: number }) {
  return (
    <button
      type="button"
      className={[ui.iconButton, className].filter(Boolean).join(" ")}
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon size={size} strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
}

/** One of a few: arrow keys walk through them, like a native group of radio buttons. */
export function Segments<Value extends string | number>({
  label,
  options,
  value,
  onChange,
  className,
  disabled,
}: {
  label: string;
  options: readonly { value: Value; label: ReactNode; title?: string }[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
  disabled?: boolean;
}) {
  const group = useRef<HTMLDivElement>(null);
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    const index = options.findIndex(option => option.value === value);
    const next = (index + move + options.length) % options.length;
    onChange(options[next].value);
    group.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };
  return (
    <div
      ref={group}
      className={[ui.segments, className].filter(Boolean).join(" ")}
      role="radiogroup"
      aria-label={label}
      onKeyDown={step}
    >
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          tabIndex={value === option.value ? 0 : -1}
          title={option.title}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={ui.switch} onClick={() => onChange(!checked)}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <i aria-hidden="true" />
    </button>
  );
}

/* ---------- Menu -------------------------------------------------------------------------------------------------- */

const MenuClose = createContext<() => void>(() => {});
const rowsOf = (panel: HTMLElement | null) =>
  Array.from(panel?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input, select") ?? []).filter(
    row => row.tabIndex >= 0,
  );

/**
 * A small menu next to its button; on a phone it comes up from below with large rows. It lies in the top layer, so no
 * strip or panel cuts it off. Escape and a tap beside it close it, arrow keys walk through the rows; a button inside
 * with `data-close` closes it after its own work.
 */
export function CoachMenu({
  label,
  icon,
  children,
  align = "end",
  up = false,
  title,
  trigger,
  className,
  wide,
}: {
  label: string;
  icon?: LucideIcon;
  children: ReactNode;
  /** `beside` opens to the right of the button. */
  align?: "start" | "end" | "center" | "beside";
  up?: boolean;
  /** Heading of the sheet on a phone. */
  title?: string;
  trigger?: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const Icon = icon;
  const close = useCallback((focus = true) => {
    setOpen(false);
    if (focus) button.current?.focus({ preventScroll: true });
  }, []);
  useCloseRequest(open, close);
  useLayoutEffect(() => {
    const node = panel.current;
    if (!open || !node) return;
    node.showPopover?.();
    const place = () => {
      const from = button.current?.getBoundingClientRect();
      node.style.left = node.style.top = "";
      if (!from || window.matchMedia("(max-width: 760px)").matches) return;
      const [w, h] = [node.offsetWidth, node.offsetHeight];
      const wished = {
        start: from.left - 4,
        end: from.right - w + 4,
        center: from.left + (from.width - w) / 2,
        beside: from.right + 10,
      }[align];
      const [above, below] = [from.top - h - 10, from.bottom + 8];
      const down =
        align === "beside"
          ? from.top + (from.height - h) / 2
          : up
            ? above >= 8
              ? above
              : below
            : below + h <= window.innerHeight - 8
              ? below
              : above;
      node.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, wished)) + "px";
      node.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, down)) + "px";
    };
    place();
    rowsOf(node)[0]?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(node);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [align, open, up]);
  useEffect(() => {
    if (!open) return;
    // The tap that closes the menu does nothing else: on the field it would set a player.
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target) || root.current?.contains(target)) return;
      swallow(event);
      document.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => document.removeEventListener("click", swallow, true), 500);
      setOpen(false);
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      swallow(event);
      close();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [close, open]);
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key] ?? 0;
    if (event.defaultPrevented || (!move && event.key !== "Home" && event.key !== "End")) return;
    const rows = rowsOf(panel.current);
    if (!rows.length) return;
    event.preventDefault();
    event.stopPropagation();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : (at + move + rows.length) % rows.length;
    rows[next].focus();
  };
  return (
    <div ref={root} className={[ui.menu, className].filter(Boolean).join(" ")}>
      <button
        ref={button}
        type="button"
        className={trigger ? ui.menuTrigger : ui.iconButton}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
      >
        {trigger ?? (Icon && <Icon size={19} strokeWidth={1.7} aria-hidden="true" />)}
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          popover="manual"
          role="dialog"
          aria-label={title ?? label}
          className={ui.menuPanel}
          data-wide={wide || undefined}
          onKeyDown={walk}
          onClick={event => {
            if ((event.target as Element).closest("[data-close]")) close();
          }}
        >
          {title && <p className={ui.menuTitle}>{title}</p>}
          <MenuClose.Provider value={close}>{children}</MenuClose.Provider>
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon: Icon,
  children,
  hint,
  keys,
  danger,
  href,
  onSelect,
  disabled,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  hint?: string;
  keys?: string;
  danger?: boolean;
  href?: string;
  onSelect?: () => void;
  disabled?: boolean;
}) {
  const close = useContext(MenuClose);
  const content = (
    <>
      {Icon && <Icon size={18} strokeWidth={1.7} aria-hidden="true" />}
      <span>
        {children}
        {hint && <small>{hint}</small>}
      </span>
      {keys && <kbd>{keys}</kbd>}
    </>
  );
  if (href)
    return (
      <a className={ui.menuItem} href={href}>
        {content}
      </a>
    );
  return (
    <button
      type="button"
      className={ui.menuItem}
      data-danger={danger || undefined}
      disabled={disabled}
      onClick={() => {
        close();
        onSelect?.();
      }}
    >
      {content}
    </button>
  );
}
export const MenuLine = () => <hr className={ui.menuLine} />;

/* ---------- Dialog and panel --------------------------------------------------------------------------------------- */

/** Head and body shared by dialogs and panels; on a phone the head is the handle of the sheet. */
function SheetHead({
  id,
  title,
  intro,
  introId,
  locale,
  close,
  handlers,
  toggle,
}: {
  id: string;
  title: ReactNode;
  intro?: string;
  introId?: string;
  locale: CoachLocale;
  close: () => void;
  handlers: ReturnType<typeof useSheetGesture>["handlers"];
  toggle: () => void;
}) {
  return (
    <header className={ui.sheetHead} {...handlers}>
      <button
        type="button"
        className={"cms-sheet-grabber " + ui.grabber}
        aria-label={coachText(locale, "Größe des Blatts ändern", "Change size of the sheet")}
        onClick={toggle}
      />
      <div>
        <h2 id={id}>{title}</h2>
        {intro && <p id={introId}>{intro}</p>}
      </div>
      <button type="button" className={ui.close} aria-label={coachText(locale, "Schließen", "Close")} onClick={close}>
        <X size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </header>
  );
}

export function CoachDialog({
  title,
  intro,
  children,
  close,
  locale = "de",
  className,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
  close: () => void;
  locale?: CoachLocale;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const introId = useId();
  const { detent, setDetent, handlers } = useSheetGesture(close);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={[ui.dialog, className].filter(Boolean).join(" ")}
      aria-labelledby={headingId}
      aria-describedby={intro ? introId : undefined}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className={ui.dialogBody} data-sheet="" data-detent={detent}>
        <SheetHead
          id={headingId}
          introId={introId}
          title={title}
          intro={intro}
          locale={locale}
          close={close}
          handlers={handlers}
          toggle={() => setDetent(detent === "large" ? "medium" : "large")}
        />
        <div className={ui.sheetScroll}>{children}</div>
      </div>
    </dialog>
  );
}

/** Details beside the board: a floating card on the right, a sheet from below on a phone. The board stays usable. */
export function CoachPanel({
  title,
  children,
  close,
  locale,
  className,
  label,
}: {
  title: ReactNode;
  children: ReactNode;
  close: () => void;
  locale: CoachLocale;
  className?: string;
  label: string;
}) {
  const id = useId();
  const { detent, setDetent, handlers } = useSheetGesture(close, true);
  return (
    <aside
      className={[ui.panel, className].filter(Boolean).join(" ")}
      data-sheet=""
      data-detent={detent}
      aria-label={label}
      onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
    >
      <SheetHead
        id={id}
        title={title}
        locale={locale}
        close={close}
        handlers={handlers}
        toggle={() => setDetent(detent === "large" ? "medium" : "large")}
      />
      <div className={ui.sheetScroll}>{children}</div>
    </aside>
  );
}

export function CoachPitch({
  svg,
  className,
  ...props
}: Omit<ComponentPropsWithRef<"div">, "children" | "dangerouslySetInnerHTML"> & { svg: string }) {
  return (
    <div
      className={[ui.pitch, className].filter(Boolean).join(" ")}
      {...props}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function PitchLegend({
  locale,
  sport = "rugby",
  look = "field",
}: {
  locale: CoachLocale;
  sport?: CoachSport;
  /** On the blackboard the teams are circles and crosses. */
  look?: CoachLook;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const brand = useCoachBrand();
  const entries = useMemo(() => {
    const kit = coachKit(brand, coachGround(sport, "full", look).base);
    return legendKinds.map(kind => ({ kind, ...legendArt(kind, { sport, kit, look }) }));
  }, [brand, look, sport]);
  return (
    <ul className={ui.legend} aria-label={t("Legende", "Legend")}>
      {entries.map(({ kind, width, body }) => (
        <li key={kind}>
          <svg
            className={ui.art}
            width={width}
            height={24}
            viewBox={`0 0 ${width} 24`}
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: body }}
          />
          {kind === "attack"
            ? t("Eigenes Team", "Own team")
            : kind === "defence"
              ? t("Gegner", "Opponents")
              : sportPieceLabel(kind, locale, sport)}
        </li>
      ))}
    </ul>
  );
}

/* ---------- Server ------------------------------------------------------------------------------------------------ */

export class CoachApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: Record<string, unknown>,
  ) {
    super(typeof payload.error === "string" ? payload.error : "request_failed");
  }
}

export async function coachRequest<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    // Beside the pitch the network may simply go silent; then one wants to know instead of waiting.
    signal: AbortSignal.timeout?.(30_000),
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new CoachApiError(response.status, result);
  return result as T;
}

export function coachError(error: unknown, locale: CoachLocale) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  if (error instanceof CoachApiError) {
    if (error.status === 401 || error.status === 403 || error.status === 410)
      return t("Der Zugang ist abgelaufen oder wurde widerrufen.", "Access expired or was revoked.");
    if (error.status === 404) return t("Diese Taktik ist nicht mehr verfügbar.", "This play is no longer available.");
    if (error.status === 409)
      return t(
        "Jemand hat eine neuere Version gespeichert. Lade den neuen Stand, um weiterzuarbeiten.",
        "Someone saved a newer version. Load it to continue editing.",
      );
    if (error.status === 429)
      return t(
        "Zu viele Versuche. Warte einen Moment und versuche es erneut.",
        "Too many attempts. Wait a moment and try again.",
      );
    if (error.status === 400 || error.status === 413 || error.status === 422)
      return t("Prüfe die Eingaben und versuche es erneut.", "Check your entries and try again.");
  }
  return t("Das hat gerade nicht geklappt. Versuche es erneut.", "That didn’t work. Try again.");
}
