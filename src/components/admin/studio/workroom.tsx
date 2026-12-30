"use client";

// The workroom: one room for every creative tool of the CMS (Design Studio, Social Studio, post planner,
// presentations). Its frame wears the website's dark colour, the floor is neutral. What is being made lies in the
// middle, tools stand on the left, the controls of the selection sit in the middle of the head, everything else comes
// on request and leaves again. On phones the same parts move to the bottom, within reach of the thumb.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  CloudOff,
  LoaderCircle,
  Minus,
  Plus,
  Redo2,
  TriangleAlert,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Kbd, Menu, MenuItem, MenuLine } from "../admin-kit";
import { useSheetGesture } from "../sheet-gesture";
import styles from "./studio.module.css";
import "./studio.css";

const join = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/** At and above this width the controls of the selection stand in the head; below they float at the bottom. */
export const WIDE_ROOM = "(min-width: 1100px)";
export const PHONE_ROOM = "(max-width: 759px)";

/** A media query as state: false on the server, right from the first moment in the browser. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * A toolbar is one stop of the Tab key; the arrow keys move inside it. Works on the buttons it finds, so a toolbar may
 * change its contents with the selection.
 */
export function useToolbarKeys(ref: RefObject<HTMLElement | null>, vertical = false) {
  const controls = useCallback(
    () =>
      [
        ...(ref.current?.querySelectorAll<HTMLElement>(
          "button, a[href], input, select, [role='combobox'], [role='slider']",
        ) ?? []),
      ].filter(node => !node.closest("[popover], [data-floating]") && !node.matches(":disabled")),
    [ref],
  );
  useLayoutEffect(() => {
    const list = controls();
    if (!list.length) return;
    const current = list.find(node => node === document.activeElement) ?? list.find(node => node.dataset.stop === "");
    for (const node of list) {
      const stop = node === (current ?? list[0]);
      node.tabIndex = stop ? 0 : -1;
      if (stop) node.dataset.stop = "";
      else delete node.dataset.stop;
    }
  });
  return useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const target = event.target as HTMLElement;
      if (event.altKey || event.ctrlKey || event.metaKey || target.closest("[popover], [data-floating]")) return;
      const typing = target.matches("input:not([type='range']), textarea, select");
      const next = vertical ? "ArrowDown" : "ArrowRight";
      const previous = vertical ? "ArrowUp" : "ArrowLeft";
      if (![next, previous, "Home", "End"].includes(event.key) || typing || target.matches("[type='range']")) return;
      const list = controls();
      const at = list.indexOf(target);
      if (at < 0) return;
      event.preventDefault();
      event.stopPropagation();
      const to =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? list.length - 1
            : (at + (event.key === next ? 1 : -1) + list.length) % list.length;
      list.forEach((node, index) => {
        node.tabIndex = index === to ? 0 : -1;
        if (index === to) node.dataset.stop = "";
        else delete node.dataset.stop;
      });
      list[to].focus();
      list[to].scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    [controls, vertical],
  );
}

const FRAME_PARTS =
  "aside, header, nav, footer, .cms-rail, .cms-topbar, .cms-command-line, .cms-skip-link, [data-workspace-dock]";
/** While a workroom is open, the navigation behind it can neither be reached with Tab nor read out. */
function useCoverFrame(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const room = ref.current;
    if (!room) return;
    const covered: HTMLElement[] = [];
    let node: HTMLElement | null = room;
    while (node && !node.classList.contains("cms-app--glass")) {
      const parent: HTMLElement | null = node.parentElement;
      for (const other of parent?.children ?? []) {
        if (other === node || !(other instanceof HTMLElement) || other.inert) continue;
        if (!other.matches(FRAME_PARTS)) continue;
        other.inert = true;
        covered.push(other);
      }
      node = parent;
    }
    return () => {
      for (const other of covered) other.inert = false;
    };
  }, [ref]);
}

export type WorkState = "saved" | "saving" | "dirty" | "error" | "conflict";

/** The element of the open room: what a control of the head opens is drawn in it, above the floor. */
const RoomContext = createContext<HTMLElement | null>(null);

export interface WorkroomProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  ref?: Ref<HTMLDivElement>;
  /** Name of the whole room for screen readers. */
  label: string;
  back: { label: string; onClick: () => void; disabled?: boolean };
  name: string;
  /** What the name field is called; only where the name can be changed (`onName`). */
  nameLabel?: string;
  onName?: (value: string) => void;
  nameMaxLength?: number;
  state: WorkState;
  stateText: string;
  /** Beside the state: "Erneut versuchen" after a failed save. */
  stateAction?: { label: string; onClick: () => void };
  /** The middle of the head on wide screens: what belongs to the selection. */
  bar?: ReactNode;
  barLabel?: string;
  /** Beside undo and redo. */
  end?: ReactNode;
  undo?: { can: boolean; onClick: () => void; keys: string };
  redo?: { can: boolean; onClick: () => void; keys: string };
  /** Tools on the left; phones show `dock` instead. */
  tools?: ReactNode;
  toolsLabel?: string;
  toolsProps?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string | undefined>;
  dock?: ReactNode;
  /** Tablets: the controls of the selection float above the floor. */
  floating?: ReactNode;
  /** Escape in the head returns to what is being made. */
  onLeaveBar?: () => void;
  children: ReactNode;
}

export function Workroom({
  ref,
  label,
  back,
  name,
  nameLabel,
  onName,
  nameMaxLength = 120,
  state,
  stateText,
  stateAction,
  bar,
  barLabel,
  end,
  undo,
  redo,
  tools,
  toolsLabel,
  toolsProps,
  dock,
  floating,
  onLeaveBar,
  children,
  className,
  ...props
}: WorkroomProps) {
  const { t } = useAdminLanguage();
  const room = useRef<HTMLDivElement>(null);
  const [roomNode, setRoomNode] = useState<HTMLDivElement | null>(null);
  const attach = useCallback(
    (node: HTMLDivElement | null) => {
      room.current = node;
      setRoomNode(node);
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const middle = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  useCoverFrame(room);
  const barKeys = useToolbarKeys(middle);
  const railKeys = useToolbarKeys(rail, true);
  const phone = useMedia(PHONE_ROOM);
  // Alt+F10 is the known way from a document into its toolbar.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "F10" || !event.altKey) return;
      const target = middle.current?.querySelector<HTMLElement>("[data-stop]");
      if (!target) return;
      event.preventDefault();
      target.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div
      {...props}
      ref={attach}
      className={join(styles.room, className)}
      data-workroom=""
      data-tools={tools ? undefined : "none"}
      data-dock={dock ? "" : undefined}
      role="region"
      aria-label={label}
    >
      <header className={styles.head}>
        <div className={styles.start}>
          <button
            type="button"
            className={styles.groundButton}
            data-action="back"
            aria-label={back.label}
            title={back.label}
            disabled={back.disabled}
            onClick={back.onClick}
          >
            <ChevronLeft size={21} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <div className={styles.work}>
            <h1 className={styles.srOnly}>{name}</h1>
            {onName ? (
              <span className={styles.name} data-value={name || " "}>
                <input
                  aria-label={nameLabel}
                  value={name}
                  maxLength={nameMaxLength}
                  size={1}
                  spellCheck={false}
                  onChange={event => onName(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                />
              </span>
            ) : (
              <strong className={styles.nameText}>{name}</strong>
            )}
            <span className={styles.state} data-state={state}>
              <span role="status">
                {state === "saving" ? (
                  <LoaderCircle size={13} className="cms-spin" aria-hidden="true" />
                ) : state === "saved" ? (
                  <Check size={14} strokeWidth={2} aria-hidden="true" />
                ) : state === "error" ? (
                  <CloudOff size={14} aria-hidden="true" />
                ) : state === "conflict" ? (
                  <TriangleAlert size={14} aria-hidden="true" />
                ) : null}
                <span>{stateText}</span>
              </span>
              {stateAction && (
                <button type="button" onClick={stateAction.onClick}>
                  {stateAction.label}
                </button>
              )}
            </span>
          </div>
        </div>
        {bar && (
          <div
            ref={middle}
            className={styles.bar}
            role="toolbar"
            aria-label={barLabel}
            data-room-bar=""
            onKeyDown={event => {
              if (event.key === "Escape" && !event.defaultPrevented && onLeaveBar) {
                event.stopPropagation();
                onLeaveBar();
                return;
              }
              barKeys(event);
            }}
          >
            {bar}
          </div>
        )}
        <div className={styles.end}>
          {undo && (
            <button
              type="button"
              className={styles.groundButton}
              data-action="undo"
              aria-label={t("Rückgängig")}
              title={t("Rückgängig ({keys})", { keys: undo.keys })}
              disabled={!undo.can}
              onClick={undo.onClick}
            >
              <Undo2 size={19} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {redo && (
            <button
              type="button"
              className={styles.groundButton}
              data-action="redo"
              data-hide={phone ? "" : undefined}
              aria-label={t("Wiederholen")}
              title={t("Wiederholen ({keys})", { keys: redo.keys })}
              disabled={!redo.can}
              onClick={redo.onClick}
            >
              <Redo2 size={19} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {end}
        </div>
      </header>
      {tools && (
        <div
          {...toolsProps}
          ref={rail}
          className={styles.rail}
          data-rail=""
          role="toolbar"
          aria-orientation="vertical"
          aria-label={toolsLabel}
          onKeyDown={railKeys}
        >
          {tools}
        </div>
      )}
      <div className={styles.floor} data-floor="">
        <RoomContext.Provider value={roomNode}>{children}</RoomContext.Provider>
        {floating && (
          <div className={styles.floating} data-bottom-overlay="">
            {floating}
          </div>
        )}
      </div>
      {dock && <div className={styles.dock}>{dock}</div>}
    </div>
  );
}

/* ---------- Head ---------------------------------------------------------------------------------------------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string | boolean | undefined>;

/** An icon on the dark frame. */
export const groundButtonClass = styles.groundButton;

/** The one main action of a room. It is light on the dark frame; the website's accent only where something goes online. */
export function RoomAction({
  icon: Icon,
  busy,
  live,
  children,
  className,
  ...props
}: ButtonProps & { icon?: LucideIcon; busy?: boolean; live?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={join(styles.action, className)}
      data-live={live ? "" : undefined}
      aria-busy={busy || undefined}
    >
      {busy ? (
        <LoaderCircle size={18} className="cms-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{children}</span>
    </button>
  );
}

/* ---------- The bar of the selection ---------------------------------------------------------------------------------- */

/** One control of the bar: an icon, a word, or both. */
export function BarItem({
  icon,
  label,
  text,
  expanded,
  controls,
  className,
  title,
  ...props
}: Omit<ButtonProps, "children"> & {
  icon?: ReactNode;
  label: string;
  /** What is shown beside the icon: the label itself, another short text or nothing. */
  text?: ReactNode | true;
  expanded?: boolean;
  controls?: string;
}) {
  const shown = text === true ? label : text;
  return (
    <button
      type="button"
      {...props}
      className={join(styles.barItem, className)}
      aria-label={text === true ? undefined : label}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      title={title ?? (text === true ? undefined : label)}
      data-icon-only={shown ? undefined : ""}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {shown && <span className={styles.barText}>{shown}</span>}
    </button>
  );
}

export function BarLine() {
  return <i className={styles.barLine} aria-hidden="true" />;
}

/** A small round sample of a colour inside a bar. */
export function ColorDot({ color, ring }: { color: string | null | undefined; ring?: boolean }) {
  return (
    <span
      className={styles.dot}
      data-none={!color || undefined}
      data-ring={ring || undefined}
      style={color ? ({ "--dot": color } as CSSProperties) : undefined}
    />
  );
}

/* ---------- Tools on the left ----------------------------------------------------------------------------------------- */

export function RailItem({
  icon,
  label,
  expanded,
  controls,
  ...props
}: Omit<ButtonProps, "children"> & { icon: ReactNode; label: string; expanded?: boolean; controls?: string }) {
  return (
    <button
      type="button"
      {...props}
      className={styles.railItem}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </button>
  );
}
export function RailSpace() {
  return <i className={styles.railSpace} aria-hidden="true" />;
}

/* ---------- Dock on phones -------------------------------------------------------------------------------------------- */

export function DockItem({
  icon,
  label,
  expanded,
  controls,
  danger,
  ...props
}: Omit<ButtonProps, "children"> & {
  icon: ReactNode;
  label: string;
  expanded?: boolean;
  controls?: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      className={styles.dockItem}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      data-danger={danger || undefined}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </button>
  );
}
/** The row of a dock: scrolls sideways when there is more than fits, the last item shows that by being cut. */
export function DockRow({ label, children, ...props }: HTMLAttributes<HTMLDivElement> & { label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const keys = useToolbarKeys(ref);
  return (
    <div {...props} ref={ref} className={styles.dockRow} role="toolbar" aria-label={label} onKeyDown={keys}>
      {children}
    </div>
  );
}

/* ---------- Sheets that come and go ------------------------------------------------------------------------------------ */

/**
 * A sheet over the floor: a library on the left (closes after the choice), properties on the right (stay until closed).
 * On phones it comes up from the bottom, follows the finger down and closes with the back button.
 */
export function FloorSheet({
  side,
  title,
  onClose,
  children,
  footer,
  className,
  id,
  focus = true,
  headingLevel: Heading = "h2",
  ...props
}: Omit<HTMLAttributes<HTMLElement>, "title"> &
  Record<`data-${string}`, string | boolean | undefined> & {
    side: "left" | "right";
    title: string;
    onClose: () => void;
    footer?: ReactNode;
    /** Moves the focus into the sheet when it opens and back to where it came from when it closes. */
    focus?: boolean;
    headingLevel?: "h2" | "h3";
  }) {
  const { t } = useAdminLanguage();
  const sheet = useRef<HTMLElement>(null);
  const { handlers } = useSheetGesture(onClose, true);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!focus) return;
    const from = document.activeElement as HTMLElement | null;
    const node = sheet.current;
    if (node && !node.contains(document.activeElement))
      (node.querySelector<HTMLElement>("[data-autofocus]") ?? node).focus({ preventScroll: true });
    return () => {
      if (node?.contains(document.activeElement) || document.activeElement === document.body)
        from?.focus?.({ preventScroll: true });
    };
  }, [focus]);
  return (
    <section
      {...props}
      ref={sheet}
      id={id}
      className={join(styles.sheet, className)}
      data-side={side}
      data-sheet=""
      data-bottom-overlay=""
      tabIndex={-1}
      aria-label={title}
      onKeyDown={event => {
        props.onKeyDown?.(event);
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        close.current();
      }}
    >
      <header className={styles.sheetHead} {...handlers}>
        <span className={styles.grip} aria-hidden="true" />
        <Heading>{title}</Heading>
        <button
          type="button"
          className={styles.sheetClose}
          data-action="close"
          aria-label={t("{title} schließen", { title })}
          title={t("Schließen")}
          onClick={onClose}
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>
      <div className={styles.sheetBody}>{children}</div>
      {footer && <footer className={styles.sheetFoot}>{footer}</footer>}
    </section>
  );
}

/**
 * Taps on the buttons of a panel must not take the focus from the text being typed, so the keyboard stays open. Only
 * the mouse event is cancelled (the focus moves there); cancelling the pointer event would cost the click in Safari.
 */
export function keepTyping(event: ReactMouseEvent) {
  if (!(event.target as HTMLElement).closest("input, select, textarea, [contenteditable='true']"))
    event.preventDefault();
}

/**
 * What a control of the bar opens. On wide screens it hangs below its button, on tablets it is a card above the bar,
 * on phones a sheet. Not modal: the work stays visible and can be changed while it is open.
 */
export function RoomTray({
  id,
  title,
  onClose,
  keepTextFocus = false,
  width = 320,
  scroll = true,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLElement>, "title"> &
  Record<`data-${string}`, string | boolean | undefined> & {
    id: string;
    title: string;
    onClose: () => void;
    /** A text is being typed: the panel does not take the focus. */
    keepTextFocus?: boolean;
    width?: number;
    /** False when the content scrolls a part of itself (a search field that stays, a list below it). */
    scroll?: boolean;
  }) {
  const { t } = useAdminLanguage();
  const room = useContext(RoomContext);
  const large = useMedia(WIDE_ROOM);
  const panel = useRef<HTMLElement>(null);
  const { handlers } = useSheetGesture(onClose, true);
  const [left, setLeft] = useState<number | null>(null);
  // Below the button that opened it, also when the bar changes with the selection.
  useLayoutEffect(() => {
    if (!large || !room) return;
    const place = () => {
      const anchor = room.querySelector<HTMLElement>(`[data-room-bar] [aria-controls="${CSS.escape(id)}"]`);
      const box = anchor?.getBoundingClientRect();
      const middle = box ? box.left + box.width / 2 : room.clientWidth / 2;
      setLeft(Math.round(Math.max(8, Math.min(room.clientWidth - width - 8, middle - width / 2))));
    };
    place();
    const bar = room.querySelector<HTMLElement>("[data-room-bar]");
    const observer = new ResizeObserver(place);
    observer.observe(room);
    if (bar) observer.observe(bar);
    return () => observer.disconnect();
  }, [large, room, id, width]);
  const typing = useRef(keepTextFocus);
  const placed = !large || left !== null;
  useEffect(() => {
    // Only once it stands in its place: before that it is hidden and cannot take the focus.
    if (typing.current || !large || !placed) return;
    const node = panel.current;
    const from = document.activeElement as HTMLElement | null;
    if (node && !node.contains(from)) node.focus({ preventScroll: true });
    return () => {
      if ((node?.contains(document.activeElement) || document.activeElement === document.body) && from?.isConnected)
        from.focus({ preventScroll: true });
    };
  }, [large, placed]);
  const body = (
    <section
      {...props}
      ref={panel}
      id={id}
      className={styles.tray}
      data-placed={placed ? "" : undefined}
      data-sheet=""
      data-floating=""
      data-bottom-overlay={large ? undefined : ""}
      tabIndex={-1}
      aria-label={title}
      style={large ? { left: left ?? 0, width } : undefined}
      onMouseDown={keepTextFocus ? keepTyping : undefined}
      onKeyDown={event => {
        props.onKeyDown?.(event);
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      {!large && (
        <header className={styles.sheetHead} {...handlers}>
          <span className={styles.grip} aria-hidden="true" />
          <h2>{title}</h2>
          <button
            type="button"
            className={styles.sheetClose}
            data-action="close"
            aria-label={t("{title} schließen", { title })}
            title={t("Schließen")}
            onClick={onClose}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>
      )}
      <div className={styles.trayBody} data-scroll={scroll ? "" : undefined}>
        {children}
      </div>
    </section>
  );
  return large && room ? createPortal(body, room) : body;
}

/* ---------- Zoom -------------------------------------------------------------------------------------------------------- */

/** Bottom right in every room: smaller, the current size with the view menu, larger. */
export function ZoomPill({
  value,
  fit,
  onStep,
  onFit,
  onActual,
  mod,
  children,
  actualLabel,
}: {
  value: string;
  fit: boolean;
  onStep: (direction: 1 | -1) => void;
  onFit: () => void;
  onActual?: () => void;
  mod: string;
  actualLabel?: string;
  /** Further entries of the view menu. */
  children?: ReactNode;
}) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.zoom} role="group" aria-label={t("Ansicht")}>
      <button
        type="button"
        aria-label={t("Verkleinern")}
        title={t("Verkleinern ({keys})", { keys: `${mod}+−` })}
        onClick={() => onStep(-1)}
      >
        <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <Menu
        label={t("Ansicht")}
        className={styles.zoomValue}
        align="end"
        side="top"
        trigger={
          <>
            <span className={styles.srOnly}>{t("Ansicht, Größe")} </span>
            {value}
          </>
        }
      >
        <MenuItem checked={fit} end={<Kbd>{`${mod}+0`}</Kbd>} onSelect={onFit}>
          {t("Einpassen")}
        </MenuItem>
        {onActual && (
          <MenuItem end={<Kbd>{`${mod}+1`}</Kbd>} onSelect={onActual}>
            {actualLabel ?? t("Tatsächliche Größe")}
          </MenuItem>
        )}
        {children && <MenuLine />}
        {children}
      </Menu>
      <button
        type="button"
        aria-label={t("Vergrößern")}
        title={t("Vergrößern ({keys})", { keys: `${mod}+＋` })}
        onClick={() => onStep(1)}
      >
        <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
