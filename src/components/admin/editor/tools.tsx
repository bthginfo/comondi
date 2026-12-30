"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { LucideIcon } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { useSheetGesture } from "../sheet-gesture";
import styles from "./tools.module.css";

/**
 * The parts of the bar that belongs to the selected thing. A press on a tool never takes the cursor out of the text
 * that is being written, so a heading can become larger while somebody types.
 */

/** On a phone the tools stand at the lower edge and what they open comes from there as a sheet. */
export const PhoneContext = createContext(false);
/** How much of the page a sheet covers: the selected thing moves above it. */
export const CoverContext = createContext<(height: number) => void>(() => undefined);

/** The tools of a bar that can be used right now; a tool that only keeps its place (data-away) is none of them. */
const readyTools = (root: HTMLElement | null) =>
  [...(root?.querySelectorAll<HTMLElement>("button, a[href]") ?? [])].filter(
    tool => !tool.closest("[popover]") && !(tool as HTMLButtonElement).disabled && !("away" in tool.dataset),
  );
/** Those of them that the width of the bar shows. Asking for it makes the browser lay out the page. */
const toolsOf = (root: HTMLElement | null) => readyTools(root).filter(tool => tool.getClientRects().length);

/** One stop for the Tab key; the arrow keys move inside, Escape leads back to the page. */
export function Toolbar({
  label,
  className = "",
  onLeave,
  children,
}: {
  label: string;
  className?: string;
  onLeave: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLElement | null>(null);
  const inside = useRef(false);
  const ready = useRef<HTMLElement[]>([]);
  const settle = useCallback(() => {
    const tools = toolsOf(root.current);
    if (!current.current || !tools.includes(current.current)) current.current = tools[0] ?? null;
    for (const tool of tools) tool.tabIndex = tool === current.current ? 0 : -1;
  }, []);
  useLayoutEffect(() => {
    // This runs with every letter somebody types. The stop is only chosen again when a tool came, went or changed.
    const now = readyTools(root.current);
    if (now.length !== ready.current.length || now.some((tool, index) => tool !== ready.current[index])) {
      ready.current = now;
      settle();
    }
    // The tool somebody pressed with the keyboard is gone: the keys stay in the bar.
    if (inside.current && (!document.activeElement || document.activeElement === document.body))
      current.current?.focus({ preventScroll: true });
  });
  // A narrower bar hides some of its tools.
  useEffect(() => {
    if (!root.current) return;
    const observer = new ResizeObserver(settle);
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [settle]);
  function onKeyDown(event: KeyboardEvent) {
    if ((event.target as Element).closest("[popover]")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onLeave();
      return;
    }
    const step = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[event.key];
    if (!step) return;
    event.preventDefault();
    const tools = toolsOf(root.current);
    const at = tools.indexOf(document.activeElement as HTMLElement);
    const next =
      step === -Infinity ? 0 : step === Infinity ? tools.length - 1 : (at + step + tools.length) % tools.length;
    tools[next]?.focus();
  }
  return (
    <div
      ref={root}
      role="toolbar"
      aria-label={label}
      className={className}
      data-canvas-tools=""
      onKeyDown={onKeyDown}
      onBlur={event => {
        if (event.relatedTarget) inside.current = false;
      }}
      onPointerDownCapture={() => (inside.current = false)}
      onFocus={event => {
        inside.current = true;
        const tool = event.target as HTMLElement;
        if (tool.closest("[popover]") || tool === current.current) return;
        if (current.current) current.current.tabIndex = -1;
        current.current = tool;
        tool.tabIndex = 0;
      }}
      onMouseDown={event => {
        if (!(event.target as Element).closest("input, textarea, select, [popover]")) event.preventDefault();
      }}
    >
      {children}
    </div>
  );
}

export function Tool({
  icon: Icon,
  label,
  text = false,
  fold = false,
  pressed,
  disabled,
  tone,
  strong,
  help,
  action,
  onSelect,
}: {
  icon?: LucideIcon;
  label: string;
  /** Shows the words; otherwise the symbol alone, with the words as its name. */
  text?: boolean;
  /** Words where there is room, the symbol where there is not. */
  fold?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  tone?: "danger";
  strong?: boolean;
  help?: string;
  action?: string;
  onSelect: () => void;
}) {
  const words = text || fold;
  return (
    <button
      type="button"
      className={styles.tool}
      data-fold={fold || undefined}
      data-symbol={!words || undefined}
      data-strong={strong || undefined}
      data-tone={tone}
      data-help={help}
      data-action={action}
      aria-pressed={pressed}
      aria-label={words && !fold ? undefined : label}
      title={words && !fold ? undefined : label}
      disabled={disabled}
      onClick={onSelect}
    >
      {Icon && <Icon size={17} strokeWidth={1.7} aria-hidden="true" />}
      {words && <span>{label}</span>}
    </button>
  );
}

export const ToolLine = () => <i className={styles.line} aria-hidden="true" />;

/**
 * A small panel of a tool: below its button on a computer, a sheet of the lower half on a phone. It closes with
 * Escape, a click beside it, a short swipe and the back button.
 */
export function Flyout({
  label,
  name,
  icon: Icon,
  trigger,
  text = false,
  fold = false,
  align = "center",
  wide = false,
  away = false,
  help,
  control,
  onOpen,
  onClose,
  children,
}: {
  label: string;
  /** What the button is called where it shows words of its own; they belong into its name. */
  name?: string;
  icon?: LucideIcon;
  /** Replaces the words of the button. */
  trigger?: ReactNode;
  text?: boolean;
  fold?: boolean;
  align?: "start" | "center" | "end";
  wide?: boolean;
  /** The button keeps its place but is not shown; something else opens the panel (control). */
  away?: boolean;
  help?: string;
  control?: Ref<{ open: () => void }>;
  onOpen?: () => void;
  onClose?: () => void;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const { t } = useAdminLanguage();
  const phone = useContext(PhoneContext);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    if (panel.current?.matches(":popover-open")) panel.current.hidePopover();
  }, []);
  useImperativeHandle(
    control,
    () => ({
      open: () => {
        if (panel.current && !panel.current.matches(":popover-open")) panel.current.showPopover();
      },
    }),
    [],
  );
  const cover = useContext(CoverContext);
  const sheet = useSheetGesture(close);
  const place = useCallback(() => {
    const anchor = button.current?.getBoundingClientRect();
    const box = panel.current;
    if (!anchor || !box) return;
    if (!phone) {
      const { offsetWidth: width, offsetHeight: height } = box;
      const wanted =
        align === "start"
          ? anchor.left
          : align === "end"
            ? anchor.right - width
            : anchor.left + anchor.width / 2 - width / 2;
      const below = anchor.bottom + 8;
      const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, anchor.top - height - 8);
      box.style.left = `${Math.round(Math.max(8, Math.min(wanted, window.innerWidth - width - 8)))}px`;
      box.style.top = `${Math.round(top)}px`;
    } else {
      box.style.left = box.style.top = "";
      cover(box.offsetHeight);
    }
    box.dataset.placed = "";
  }, [phone, align, cover]);
  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    place();
    // What a panel shows can change its height (a warning about a colour that cannot be read).
    const observer = new ResizeObserver(place);
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, [open, place]);
  useEffect(() => {
    if (!open || phone) return;
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [open, phone, close]);
  const words = text || fold;
  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.tool}
        data-fold={fold || undefined}
        data-away={away || undefined}
        data-symbol={(!words && !trigger) || undefined}
        aria-label={words && !fold && !trigger ? undefined : (name ?? label)}
        title={words && !fold ? undefined : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        data-help={help}
        popoverTarget={id}
      >
        {Icon && <Icon size={17} strokeWidth={1.7} aria-hidden="true" />}
        {trigger ?? (words && <span>{label}</span>)}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        className={styles.flyout}
        data-sheet={phone ? "" : undefined}
        data-phone={phone || undefined}
        data-wide={wide || undefined}
        onToggle={event => {
          const now = event.newState === "open";
          const field = document.activeElement;
          // The sheet takes the place of the keyboard.
          if (now && phone && field instanceof HTMLElement && field.isContentEditable) field.blur();
          setOpen(now);
          if (now) onOpen?.();
          else {
            delete event.currentTarget.dataset.placed;
            if (phone) cover(0);
            onClose?.();
          }
        }}
      >
        {phone && (
          <div className={styles.sheetHead} {...sheet.handlers}>
            <strong>{label}</strong>
            <button type="button" className="cms-button cms-button--small" onClick={close}>
              {t("Fertig")}
            </button>
          </div>
        )}
        {open && (typeof children === "function" ? children(close) : children)}
      </div>
    </>
  );
}

/** A value with a step down and a step up; the value itself leads back to what the design says. */
export function Stepper({
  label,
  value,
  less,
  more,
  onLess,
  onMore,
  onReset,
}: {
  label: string;
  value: string;
  less: string;
  more: string;
  onLess?: () => void;
  onMore?: () => void;
  onReset?: () => void;
}) {
  const { t } = useAdminLanguage();
  return (
    <span className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.tool}
        data-symbol=""
        aria-label={less}
        title={less}
        disabled={!onLess}
        onClick={onLess}
      >
        <span aria-hidden="true">−</span>
      </button>
      <button
        type="button"
        className={styles.tool}
        data-value=""
        aria-label={onReset ? t("{p1}: {p2}. Zurück zur Vorgabe", { p1: label, p2: value }) : `${label}: ${value}`}
        title={onReset ? t("Zurück zur Vorgabe") : undefined}
        disabled={!onReset}
        onClick={onReset}
      >
        <span>{value}</span>
      </button>
      <button
        type="button"
        className={styles.tool}
        data-symbol=""
        aria-label={more}
        title={more}
        disabled={!onMore}
        onClick={onMore}
      >
        <span aria-hidden="true">+</span>
      </button>
    </span>
  );
}

export const variables = (values: Record<string, string | number>) => values as CSSProperties;
