"use client";

import { Check, MoreHorizontal, type LucideIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { DURATION } from "./cms-motion";

/**
 * Smaller building blocks of the workspace, next to the basic controls in admin-ui.tsx (which the sign-in page loads
 * as well). Styles: section 3 of src/styles/cms-glass.css.
 */

/* ---------- Confirmation on the button -------------------------------------------------------------------------- */

/**
 * `const [saved, confirmSaved] = useConfirmed();` The button says "Gespeichert" for a moment instead of a message
 * somewhere else: `<Button done={saved} doneLabel={t("Gespeichert")} …>`. Call `confirmSaved()` after the server's yes.
 */
export function useConfirmed(ms: number = DURATION.confirm): [boolean, (text?: string) => void] {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const confirm = useCallback(
    (text?: string) => {
      clearTimeout(timer.current);
      setDone(true);
      if (text) announce(text);
      timer.current = setTimeout(() => setDone(false), ms);
    },
    [ms],
  );
  return [done, confirm];
}

export const CMS_ANNOUNCE_EVENT = "cms:announce";
/** Says a change to screen readers without showing a message (the workspace frame holds the live region). */
export function announce(text: string) {
  window.dispatchEvent(new CustomEvent(CMS_ANNOUNCE_EVENT, { detail: text }));
}

/* ---------- Small signs ----------------------------------------------------------------------------------------- */

const noStore = () => () => {};
/** "⌘" on Apple devices, "Strg"/"Ctrl" elsewhere; the server renders the latter. */
export function useCommandKey(language: "de" | "en" = "de"): string {
  const apple = useSyncExternalStore(
    noStore,
    () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent),
    () => false,
  );
  return apple ? "⌘" : language === "en" ? "Ctrl" : "Strg";
}
/** Whether a media query matches, also while the window changes. */
export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setMatches(list.matches);
    change();
    list.addEventListener("change", change);
    return () => list.removeEventListener("change", change);
  }, [query]);
  return matches;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="cms-kbd">{children}</kbd>;
}

/** A state always has a word next to its dot. Green is reserved for "online". */
export function StateLine({
  tone = "idle",
  children,
  className = "",
}: {
  tone?: "online" | "waiting" | "problem" | "idle";
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`cms-state ${className}`} data-tone={tone}>
      <span>{children}</span>
    </span>
  );
}

/** Grey lines while something loads; they appear after 400 ms, so fast answers show nothing in between. */
export function Skeleton({ lines = 3, block = false }: { lines?: number; block?: boolean }) {
  return (
    <span className="cms-skeleton" aria-hidden="true">
      {block && <span data-shape="block" />}
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} style={{ width: `${[92, 74, 58, 83, 66][index % 5]}%` }} />
      ))}
    </span>
  );
}

/** The place of the heading while a view is on the way; `children` is the sentence for when it takes longer. */
export function Opening({ shape, children }: { shape?: "start"; children?: ReactNode }) {
  return (
    <div className="cms-opening" data-shape={shape}>
      <i aria-hidden="true" />
      {children}
    </div>
  );
}

/** Progress as a ring. Without `value` it turns until the server has answered. */
export function Ring({ value, size = 18, label }: { value?: number; size?: number; label?: string }) {
  const rest = value === undefined ? 72 : 100 - Math.min(1, Math.max(0, value)) * 100;
  return (
    <svg
      className="cms-ring"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      data-busy={value === undefined || undefined}
      style={{ "--ring-rest": rest } as CSSProperties}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="10" cy="10" r="8" />
      <circle cx="10" cy="10" r="8" pathLength={100} />
    </svg>
  );
}

/* ---------- Menu ------------------------------------------------------------------------------------------------ */

const MenuContext = createContext<() => void>(() => {});

/**
 * A menu at the place it was asked for. It opens in the top layer (`popover`), so no panel cuts it off, closes with
 * Escape, a click beside it and the back button of a phone, and arrow keys, Home, End and letters move through it.
 *
 *   <Menu label={t("Weitere Aktionen")}>
 *     <MenuItem icon={Copy} onSelect={duplicate}>{t("Duplizieren")}</MenuItem>
 *   </Menu>
 *
 * Without `trigger` the button shows three dots. `trigger` is the content of the button, `className` its look.
 */
export function Menu({
  label,
  trigger,
  className = "cms-icon-button",
  align = "start",
  side = "bottom",
  help,
  children,
}: {
  label: string;
  trigger?: ReactNode;
  className?: string;
  align?: "start" | "end";
  side?: "bottom" | "top";
  help?: string;
  children: ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const typed = useRef({ text: "", at: 0 });
  const items = () => [
    ...(panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled, [aria-disabled="true"])') ??
      []),
  ];
  function place() {
    const anchor = button.current?.getBoundingClientRect();
    const menu = panel.current;
    if (!anchor || !menu) return;
    const { offsetWidth: width, offsetHeight: height } = menu;
    const { innerWidth, innerHeight } = window;
    const wanted = align === "end" ? anchor.right - width : anchor.left;
    const below = anchor.bottom + 6,
      above = anchor.top - height - 6;
    // The other side when there is no room; never beyond the edge of the screen.
    const top =
      side === "top" ? (above >= 8 ? above : below) : below + height <= innerHeight - 8 || above < 8 ? below : above;
    menu.style.left = `${Math.round(Math.max(8, Math.min(wanted, innerWidth - width - 8)))}px`;
    menu.style.top = `${Math.round(Math.max(8, Math.min(top, innerHeight - height - 8)))}px`;
    menu.dataset.placed = "";
    menu.style.transformOrigin = `${align === "end" ? "right" : "left"} ${top < anchor.top ? "bottom" : "top"}`;
  }
  function show(last = false) {
    const menu = panel.current;
    if (!menu || menu.matches(":popover-open")) return;
    menu.showPopover();
    place();
    const list = items();
    const chosen = list.find(item => item.getAttribute("aria-checked") === "true");
    (last ? list.at(-1) : (chosen ?? list[0]))?.focus({ preventScroll: true });
  }
  const hide = useCallback(() => {
    if (panel.current?.matches(":popover-open")) panel.current.hidePopover();
  }, []);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", hide);
    return () => window.removeEventListener("resize", hide);
  }, [open, hide]);
  function onKeyDown(event: ReactKeyboardEvent) {
    const list = items(),
      at = list.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => {
      event.preventDefault();
      list[(index + list.length) % list.length]?.focus();
    };
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at < 0 ? list.length - 1 : at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(list.length - 1);
    else if (event.key === "Tab") hide();
    else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const text = (event.timeStamp - typed.current.at < 600 ? typed.current.text : "") + event.key.toLowerCase();
      typed.current = { text, at: event.timeStamp };
      const from = text.length > 1 ? at : at + 1;
      const order = [...list.slice(Math.max(0, from)), ...list.slice(0, Math.max(0, from))];
      order.find(item => item.textContent?.trim().toLowerCase().startsWith(text))?.focus();
    }
  }
  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={trigger === undefined ? label : undefined}
        title={trigger === undefined ? label : undefined}
        data-help={help}
        popoverTarget={id}
        popoverTargetAction="toggle"
        onKeyDown={event => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          show(event.key === "ArrowUp");
        }}
      >
        {trigger ?? <MoreHorizontal size={18} aria-hidden="true" />}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className="cms-menu"
        onKeyDown={onKeyDown}
        onToggle={event => {
          const now = event.newState === "open";
          setOpen(now);
          if (!now) {
            delete event.currentTarget.dataset.placed;
            return;
          }
          place();
          if (!panel.current?.contains(document.activeElement)) items()[0]?.focus({ preventScroll: true });
        }}
      >
        <MenuContext.Provider value={hide}>{children}</MenuContext.Provider>
      </div>
    </>
  );
}

export function MenuItem({
  icon: Icon,
  children,
  hint,
  end,
  href,
  external,
  tone,
  checked,
  disabled,
  keepOpen,
  onSelect,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  hint?: ReactNode;
  end?: ReactNode;
  href?: string;
  external?: boolean;
  tone?: "danger";
  /** Turns the entry into a choice: a check mark shows the current one. */
  checked?: boolean;
  disabled?: boolean;
  keepOpen?: boolean;
  onSelect?: () => void;
}) {
  const close = useContext(MenuContext);
  const content = (
    <>
      {Icon && <Icon size={16} strokeWidth={1.7} aria-hidden="true" />}
      <span>
        {children}
        {hint && <small>{hint}</small>}
      </span>
      {end}
      {checked && <Check size={16} aria-hidden="true" />}
    </>
  );
  const select = () => {
    if (!keepOpen) close();
    onSelect?.();
  };
  const role = checked === undefined ? "menuitem" : "menuitemradio";
  return href ? (
    <a
      role={role}
      tabIndex={-1}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      data-tone={tone}
      onClick={select}
    >
      {content}
    </a>
  ) : (
    <button
      type="button"
      role={role}
      aria-checked={checked}
      tabIndex={-1}
      disabled={disabled}
      data-tone={tone}
      onClick={select}
    >
      {content}
    </button>
  );
}
export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <div className="cms-menu-label" role="presentation">
      {children}
    </div>
  );
}
export function MenuLine() {
  return <hr aria-hidden="true" />;
}

/* ---------- One of a few ----------------------------------------------------------------------------------------- */

/** Two to four choices side by side. The choice applies at once and does not move (it is used all day). */
export function Segmented<Value extends string>({
  label,
  value,
  options,
  onChange,
  help,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; icon?: LucideIcon; iconOnly?: boolean }[];
  onChange: (value: Value) => void;
  help?: string;
}) {
  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = options.findIndex(option => option.value === value);
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }
  return (
    <div className="cms-segmented" role="radiogroup" aria-label={label} data-help={help} onKeyDown={onKeyDown}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          aria-label={option.iconOnly ? option.label : undefined}
          title={option.iconOnly ? option.label : undefined}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <option.icon size={16} strokeWidth={1.7} aria-hidden="true" />}
          {!option.iconOnly && option.label}
        </button>
      ))}
    </div>
  );
}
