"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import { Check, Ellipsis, LoaderCircle, Search, Undo2, X, type LucideIcon } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Menu, MenuItem, MenuLine } from "../admin-kit";
import styles from "./area.module.css";

/** The common parts of the areas behind the navigation: heading, choice, menu, confirmation, undo and empty state. */

const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** The outer element of an area. It carries the measures and colours the parts below use. */
export function Area({
  className,
  wide,
  ...props
}: HTMLAttributes<HTMLDivElement> & { wide?: boolean; ref?: RefObject<HTMLDivElement | null> }) {
  return <div {...props} className={join("cms-area", styles.area, wide && styles.wide, className)} />;
}

/** Heading of an area. The heading states what is going on, the line below names the next step. */
export function AreaHead({
  title,
  children,
  actions,
  inline,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  /** Keeps the actions beside the title on a phone too, for symbols and one short button. */
  inline?: boolean;
  className?: string;
}) {
  return (
    <header className={join(styles.head, className)} data-inline={inline || undefined}>
      <h1 className={join("cms-title", styles.title)}>{title}</h1>
      {children && <div className={styles.state}>{children}</div>}
      {actions && <div className={styles.headActions}>{actions}</div>}
    </header>
  );
}

export interface AreaSearch {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  /** Enter or the arrow down: on to the results. */
  onLeave?: () => void;
}

/** The symbol that opens the search of an area. */
export function SearchButton({ search }: { search: AreaSearch }) {
  return (
    <button
      type="button"
      className="cms-icon-button"
      aria-label={search.label}
      title={search.label}
      aria-expanded={search.open}
      onClick={() => search.onOpen(true)}
    >
      <Search size={18} strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
}

/** The open search. It takes the focus and gives the row back when it is closed. */
export function SearchLine({ search, className }: { search: AreaSearch; className?: string }) {
  const { t } = useAdminLanguage();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  const close = () => {
    search.onChange("");
    search.onOpen(false);
  };
  return (
    <label className={join("cms-search", styles.search, className)}>
      <Search size={17} aria-hidden="true" />
      <input
        ref={field}
        type="search"
        enterKeyHint="search"
        value={search.value}
        aria-label={search.label}
        placeholder={search.placeholder}
        onChange={event => search.onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Escape") {
            event.stopPropagation();
            close();
          } else if (search.onLeave && (event.key === "ArrowDown" || event.key === "Enter")) {
            event.preventDefault();
            search.onLeave();
          }
        }}
      />
      <button type="button" aria-label={t("Suche schließen")} onClick={close}>
        <X size={15} aria-hidden="true" />
      </button>
    </label>
  );
}

/** The row above a list: a choice on the left, search and rare actions on the right. An open search takes the row. */
export function AreaTools({
  search,
  children,
  end,
  className,
  help,
}: {
  search?: AreaSearch;
  children?: ReactNode;
  end?: ReactNode;
  className?: string;
  help?: string;
}) {
  return (
    <div className={join(styles.tools, className)} data-help={help}>
      {search?.open ? (
        <SearchLine search={search} />
      ) : (
        <>
          {children}
          <span className={styles.spacer} />
          {search && <SearchButton search={search} />}
          {end}
        </>
      )}
    </div>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** What stands there on a phone. */
  short?: string;
  count?: number;
  icon?: LucideIcon;
  /** Shows the icon only; the label stays as the name. */
  iconOnly?: boolean;
}

/** One choice out of a few, always visible. */
export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
  help,
  role = "group",
}: {
  label: string;
  value: T | null;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  help?: string;
  role?: "group" | "tablist";
}) {
  const tabs = role === "tablist";
  return (
    <div className={join("cms-segmented", styles.segments, className)} role={role} aria-label={label} data-help={help}>
      {options.map(({ value: option, label: text, short, count, icon: Icon, iconOnly }) => (
        <button
          key={option}
          type="button"
          disabled={disabled}
          {...(tabs
            ? { role: "tab", "aria-selected": option === value, tabIndex: option === value ? 0 : -1 }
            : { "aria-pressed": option === value })}
          aria-label={iconOnly || short ? text : undefined}
          title={iconOnly ? text : undefined}
          data-value={option}
          onClick={() => onChange(option)}
          onKeyDown={
            tabs
              ? event => {
                  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  event.preventDefault();
                  const index = options.findIndex(item => item.value === option);
                  const next = options[(index + step + options.length) % options.length];
                  onChange(next.value);
                  event.currentTarget.parentElement
                    ?.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(next.value)}"]`)
                    ?.focus();
                }
              : undefined
          }
        >
          {Icon && <Icon size={17} strokeWidth={1.7} aria-hidden="true" />}
          {!iconOnly && <span className={short && styles.long}>{text}</span>}
          {short && <span className={styles.short}>{short}</span>}
          {count !== undefined && count > 0 && <small>{count}</small>}
        </button>
      ))}
    </div>
  );
}

export interface MenuEntry {
  label: string;
  icon?: LucideIcon;
  onSelect?: () => void;
  href?: string;
  external?: boolean;
  /** Marks the current choice. */
  checked?: boolean;
  danger?: boolean;
  disabled?: boolean;
  /** Draws a line above the entry. */
  separated?: boolean;
}

/** Rarely used actions behind one button. The menu itself is the one of the frame (admin-kit.tsx). */
export function MoreMenu({
  label,
  items,
  icon: Icon,
  text,
  align = "end",
  disabled,
  help,
}: {
  label: string;
  items: (MenuEntry | false | undefined)[];
  icon?: LucideIcon;
  text?: string;
  align?: "start" | "end";
  disabled?: boolean;
  help?: string;
}) {
  const entries = items.filter((item): item is MenuEntry => Boolean(item));
  if (disabled)
    return (
      <button type="button" className="cms-icon-button" aria-label={label} disabled data-help={help}>
        <Ellipsis size={18} aria-hidden="true" />
      </button>
    );
  return (
    <Menu
      label={label}
      align={align}
      help={help}
      className={text ? "cms-button cms-button--quiet" : undefined}
      trigger={
        text || Icon ? (
          <>
            {Icon && <Icon size={17} strokeWidth={1.7} aria-hidden="true" />}
            {text ?? <span className={styles.hidden}>{label}</span>}
          </>
        ) : undefined
      }
    >
      {entries.map((item, index) => (
        <Fragment key={item.label}>
          {item.separated && index > 0 && <MenuLine />}
          <MenuItem
            icon={item.icon}
            href={item.href}
            external={item.external}
            checked={item.checked}
            disabled={item.disabled}
            tone={item.danger ? "danger" : undefined}
            onSelect={item.onSelect}
          >
            {item.label}
          </MenuItem>
        </Fragment>
      ))}
    </Menu>
  );
}

export type SaveState = "idle" | "saving" | "saved" | "error";

/** "Gespeichert" at the control that was used, for a moment; screen readers hear it once. */
export function SavedMark({ state, label, className }: { state: SaveState; label?: string; className?: string }) {
  const { t } = useAdminLanguage();
  return (
    <span className={join(styles.saved, className)} data-state={state} role="status">
      {state === "saving" && (
        <>
          <LoaderCircle size={14} strokeWidth={2} aria-hidden="true" /> {t("Wird gespeichert …")}
        </>
      )}
      {state === "saved" && (
        <>
          <Check size={14} strokeWidth={2.4} aria-hidden="true" /> {label ?? t("Gespeichert")}
        </>
      )}
    </span>
  );
}

/** Runs a save and keeps its state for SavedMark: "saved" stays for a moment, then the mark goes. */
export function useSaving() {
  const [state, setState] = useState<SaveState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = useCallback(async (save: () => Promise<unknown>) => {
    clearTimeout(timer.current);
    setState("saving");
    try {
      await save();
      setState("saved");
      timer.current = setTimeout(() => setState("idle"), 1600);
    } catch (error) {
      setState("error");
      throw error;
    }
  }, []);
  return [state, run, setState] as const;
}

export interface UndoEntry {
  id: number;
  text: string;
  undo?: () => void;
  error?: boolean;
  /** Another next step instead of the way back. */
  label?: string;
}

/** One hint at a time: what just happened, and the way back. */
export function useUndo() {
  const [entry, setEntry] = useState<UndoEntry | null>(null);
  const count = useRef(0);
  const show = useCallback(
    (text: string, undo?: () => void, error = false, label?: string) =>
      setEntry({ id: ++count.current, text, undo, error, label }),
    [],
  );
  const close = useCallback(() => setEntry(null), []);
  return { entry, show, close };
}

const UNDO_MS = 8000;

/** Stays for eight seconds and waits as long as the pointer or the focus is on it. */
export function UndoHint({ entry, onClose }: { entry: UndoEntry | null; onClose: () => void }) {
  const { t } = useAdminLanguage();
  const [held, setHeld] = useState(false);
  const left = useRef(UNDO_MS);
  const id = entry?.id;
  useEffect(() => {
    left.current = UNDO_MS;
    setHeld(false);
  }, [id]);
  useEffect(() => {
    if (id === undefined || held) return;
    const started = Date.now();
    const timer = setTimeout(onClose, left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(1200, left.current - (Date.now() - started));
    };
  }, [id, held, onClose]);
  return (
    <div className={styles.undoPlace} role="status">
      {entry && (
        <div
          key={entry.id}
          className={styles.undo}
          data-error={entry.error || undefined}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <span>{entry.text}</span>
          {entry.undo && (
            <button
              type="button"
              onClick={() => {
                // Closed first: the way back may have a message of its own.
                onClose();
                entry.undo?.();
              }}
            >
              {!entry.label && <Undo2 size={16} strokeWidth={1.9} aria-hidden="true" />}
              {entry.label ?? t("Rückgängig")}
            </button>
          )}
          <button type="button" className={styles.undoClose} aria-label={t("Hinweis schließen")} onClick={onClose}>
            <X size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Nothing here yet: says so, shows what it will look like and offers the next step. */
export function AreaEmpty({
  title,
  children,
  action,
  figure,
  level: Heading = "h2",
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Real material, for example the own contact form as a miniature. */
  figure?: ReactNode;
  level?: "h1" | "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={join(styles.empty, Boolean(figure) && styles.emptyWithFigure, className)}>
      <div className={styles.emptyText}>
        <Heading className={join("cms-title", styles.emptyTitle)}>{title}</Heading>
        {children && <div className={styles.emptyBody}>{children}</div>}
        {action && <div className={styles.emptyActions}>{action}</div>}
      </div>
      {figure && <div className={styles.emptyFigure}>{figure}</div>}
    </div>
  );
}

/** The height from the top of the element to the lower edge of the sheet, for areas whose panes scroll on their own. */
export function useFill(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const measure = () => {
      let scrolled = window.scrollY,
        parent = node.parentElement;
      let gap = 0;
      while (parent && parent !== document.body) {
        const style = getComputedStyle(parent);
        if (/(auto|scroll)/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight) {
          scrolled = parent.scrollTop;
          gap = Math.max(0, window.innerHeight - parent.getBoundingClientRect().bottom);
          break;
        }
        parent = parent.parentElement;
      }
      const top = Math.max(0, Math.round(node.getBoundingClientRect().top + scrolled));
      node.style.setProperty("--area-fill", `calc(100dvh - ${top + Math.round(gap)}px - var(--cms-frame, 0px))`);
    };
    measure();
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    if (node.parentElement) observer.observe(node.parentElement);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [ref]);
}

/** Below this width one pane fills the screen and the next one comes in from the right. */
export const SINGLE_PANE = "(max-width: 860px)";
export function useMedia(query: string) {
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

/** True while a key press belongs to a field, a dialog or an open menu instead of the area. */
export function typingElsewhere(event: KeyboardEvent, root: HTMLElement | null) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return true;
  const target = event.target as HTMLElement | null;
  if (!target || !root) return true;
  if (target.closest("input, textarea, select, [contenteditable='true'], dialog, [popover]")) return true;
  if (document.querySelector("dialog[open], [popover]:popover-open")) return true;
  // Only while the area or the main part of the page holds the focus, not the navigation next to it.
  return !(root.contains(target) || target === document.body || target.contains(root));
}

export { styles as areaStyles };
