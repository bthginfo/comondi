"use client";

// The pages, slides or scenes of a design as a strip below the work. Folded sheets show their real sides with the folds
// between the pages; free pages can be dragged to another place (or moved with Alt and the arrow keys, or the menu).

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Plus } from "lucide-react";
import { flip, tick } from "../cms-motion";
import { useToolbarKeys } from "./workroom";
import styles from "./strip.module.css";

export interface StripPage {
  id: string;
  label: string;
  /** Where the page lies, for the tooltip and screen readers. */
  hint?: string;
  /** Width divided by height. */
  ratio: number;
  number?: number;
}
export interface StripGroup {
  id: string;
  label?: string;
  pages: StripPage[];
  /** Pages of one sheet, folded: side by side without a gap. */
  joined?: boolean;
}

export function PageStrip({
  label,
  groups,
  current,
  height = 52,
  render,
  onPick,
  onMove,
  onAdd,
  addLabel,
  menu,
  children,
  ...props
}: {
  label: string;
  groups: StripGroup[];
  current: string;
  height?: number;
  render: (id: string, height: number) => ReactNode;
  onPick: (id: string) => void;
  onMove?: (id: string, index: number) => void;
  onAdd?: () => void;
  addLabel?: string;
  /** What can be done with the current page. */
  menu?: ReactNode;
  children?: ReactNode;
} & Record<`data-${string}`, string | undefined>) {
  const strip = useRef<HTMLElement>(null);
  const keys = useToolbarKeys(strip);
  const [drag, setDrag] = useState<{ id: string; at: number } | null>(null);
  const session = useRef<{ id: string; x: number; y: number; pointer: number; moving: boolean; timer: number } | null>(
    null,
  );
  const suppress = useRef(false);
  const play = useRef<(() => void) | null>(null);
  const pages = groups.flatMap(group => group.pages);
  const nodes = () => [...(strip.current?.querySelectorAll<HTMLElement>("[data-page]") ?? [])];
  useLayoutEffect(() => {
    play.current?.();
    play.current = null;
  });
  // The current page is always in view, also after keys or a change of scene.
  useEffect(() => {
    const node = strip.current?.querySelector<HTMLElement>("[data-page][aria-current='true']");
    const list = node?.parentElement?.closest<HTMLElement>("[data-scroller]");
    if (!node || !list) return;
    const box = node.getBoundingClientRect(),
      view = list.getBoundingClientRect();
    if (box.left < view.left + 24) list.scrollLeft += box.left - view.left - 24;
    else if (box.right > view.right - 24) list.scrollLeft += box.right - view.right + 24;
  }, [current, pages.length]);

  function move(id: string, index: number) {
    if (!onMove) return;
    const from = pages.findIndex(page => page.id === id);
    const to = Math.max(0, Math.min(pages.length - 1, index));
    if (from < 0 || from === to) return;
    play.current = flip(nodes());
    onMove(id, to);
    tick();
  }
  /** The gap (0 … n) that is closest to the pointer. */
  function gapAt(x: number) {
    const list = nodes();
    let gap = 0;
    for (const node of list) {
      const box = node.getBoundingClientRect();
      if (x > box.left + box.width / 2) gap++;
    }
    return gap;
  }
  const start = (event: ReactPointerEvent, id: string) => {
    if (!onMove || event.button) return;
    const target = event.currentTarget as HTMLElement;
    const pointer = event.pointerId;
    session.current = {
      id,
      x: event.clientX,
      y: event.clientY,
      pointer,
      moving: false,
      // A finger holds for a moment first, so swiping the strip still scrolls it.
      timer:
        event.pointerType === "mouse"
          ? 0
          : window.setTimeout(() => {
              const now = session.current;
              if (!now) return;
              now.moving = true;
              target.setPointerCapture?.(pointer);
              tick(14);
              setDrag({ id, at: pages.findIndex(page => page.id === id) });
            }, 300),
    };
  };
  const travel = (event: ReactPointerEvent) => {
    const now = session.current;
    if (!now || now.pointer !== event.pointerId) return;
    if (!now.moving) {
      if (Math.hypot(event.clientX - now.x, event.clientY - now.y) < 6) return;
      if (event.pointerType !== "mouse") {
        window.clearTimeout(now.timer);
        session.current = null;
        return;
      }
      now.moving = true;
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    }
    event.preventDefault();
    setDrag({ id: now.id, at: gapAt(event.clientX) });
  };
  const end = (event: ReactPointerEvent) => {
    const now = session.current;
    session.current = null;
    if (!now) return;
    window.clearTimeout(now.timer);
    if (!now.moving) return;
    suppress.current = true;
    window.setTimeout(() => (suppress.current = false), 0);
    const from = pages.findIndex(page => page.id === now.id);
    const gap = event.type === "pointercancel" ? from : gapAt(event.clientX);
    setDrag(null);
    move(now.id, gap > from ? gap - 1 : gap);
  };
  const from = drag ? pages.findIndex(page => page.id === drag.id) : -1;
  const line = drag && drag.at !== from && drag.at !== from + 1 ? drag.at : -1;
  let index = -1;
  return (
    <nav {...props} ref={strip} className={styles.strip} aria-label={label} data-bottom-strip="" onKeyDown={keys}>
      {children}
      <div className={styles.scroller} data-scroller="">
        {groups.map((group, groupIndex) => (
          <Fragment key={group.id}>
            {groupIndex > 0 && <i className={styles.between} aria-hidden="true" />}
            <div className={styles.group} data-joined={group.joined || undefined}>
              <ol>
                {group.pages.map(page => {
                  index++;
                  const at = index;
                  return (
                    <li
                      key={page.id}
                      data-line={
                        line === at ? "before" : line === at + 1 && at === pages.length - 1 ? "after" : undefined
                      }
                    >
                      <button
                        type="button"
                        className={styles.page}
                        data-page={page.id}
                        data-dragging={drag?.id === page.id || undefined}
                        aria-current={page.id === current}
                        aria-label={page.hint ? `${page.label}, ${page.hint}` : page.label}
                        title={page.hint ? `${page.label}, ${page.hint}` : page.label}
                        style={{ width: Math.max(18, Math.round(height * page.ratio)), height }}
                        onClick={event => {
                          if (suppress.current) {
                            event.preventDefault();
                            return;
                          }
                          onPick(page.id);
                        }}
                        onKeyDown={event => {
                          if (!onMove || !event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight"))
                            return;
                          event.preventDefault();
                          event.stopPropagation();
                          move(page.id, at + (event.key === "ArrowRight" ? 1 : -1));
                        }}
                        onPointerDown={event => start(event, page.id)}
                        onPointerMove={travel}
                        onPointerUp={end}
                        onPointerCancel={end}
                        onDragStart={event => event.preventDefault()}
                        onContextMenu={event => drag && event.preventDefault()}
                      >
                        <span className={styles.thumb}>{render(page.id, height)}</span>
                        {page.number !== undefined && <span className={styles.number}>{page.number}</span>}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {group.label && <span className={styles.groupLabel}>{group.label}</span>}
            </div>
          </Fragment>
        ))}
      </div>
      {(onAdd || menu) && (
        <div className={styles.actions}>
          {onAdd && (
            <button
              type="button"
              className={styles.add}
              data-page-action="add"
              aria-label={addLabel}
              title={addLabel}
              onClick={onAdd}
            >
              <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {menu}
        </div>
      )}
    </nav>
  );
}
export const stripMenuClass = styles.add;

/** Phones: which page is open. Opens the pages as a sheet. */
export function PageChip({
  children,
  expanded,
  onClick,
  controls,
}: {
  children: ReactNode;
  expanded: boolean;
  onClick: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      className={styles.chip}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
