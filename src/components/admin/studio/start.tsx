"use client";

// The start of a creative tool: the formats stand on a shelf as what they become, below them lie the recent works. It
// is an ordinary page of the CMS; only the work itself opens in the workroom (workroom.tsx).

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  ViewTransition,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import { LoaderCircle } from "lucide-react";
import { Menu } from "../admin-kit";
import { Area, AreaHead } from "../area/area";
import styles from "./start.module.css";

type Data = Record<`data-${string}`, string | undefined>;
const join = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/** The inner width of an element, known before the first picture is drawn. */
export function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const read = () => setWidth(node.clientWidth);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export function StartPage({
  title,
  state,
  actions,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLDivElement>, "title"> &
  Data & {
    title: ReactNode;
    /** One sentence: what is here and where one left off. */
    state?: ReactNode;
    actions?: ReactNode;
  }) {
  return (
    <Area wide {...props} className={join(styles.page, props.className)} data-studio-start="">
      <AreaHead title={title} actions={actions} className={styles.head}>
        {state}
      </AreaHead>
      {children}
    </Area>
  );
}

/* ---------- The shelf with the formats --------------------------------------------------------------------------------- */

export interface ShelfFormat {
  id: string;
  label: string;
  /** Measures in plain words: "1080 × 1080", "A5". */
  note: string;
  /** Height on a shelf of 900 px and the shape. */
  tall: number;
  ratio: number;
  /** Front sheet first, then up to two that lie behind it and fan out below the pointer. */
  sheets: (size: { width: number; height: number }) => ReactNode[];
  /** It is being created: a ring on the front sheet. */
  busy?: boolean;
  onOpen: () => void;
  data?: Data;
}

export function FormatShelf({
  label,
  formats,
  more,
}: {
  label: string;
  formats: ShelfFormat[];
  /** The last place: everything that is not on the shelf. */
  more?: { label: string; note: string; onOpen: () => void; data?: Data };
}) {
  const shelf = useRef<HTMLUListElement>(null);
  const width = useWidth(shelf);
  const wide = formats.reduce((sum, format) => sum + format.tall * format.ratio, 0);
  const phone = width > 0 && width < 700;
  // The whole row fits on a computer; on a phone it scrolls and the next format looks in from the side.
  const unit = !width
    ? 0
    : phone
      ? 0.8
      : Math.max(0.5, Math.min(1.3, (width - 96 - (more ? 124 : 0) - 26 * (formats.length + (more ? 0 : -1))) / wide));
  return (
    <ul ref={shelf} className={styles.shelf} aria-label={label}>
      {formats.map(format => {
        const height = Math.round(format.tall * unit);
        const size = { width: Math.round(height * format.ratio), height };
        return (
          <li key={format.id}>
            <button
              type="button"
              {...format.data}
              className={styles.format}
              aria-label={`${format.label}, ${format.note}`}
              aria-busy={format.busy || undefined}
              onClick={format.onOpen}
            >
              <span className={styles.stack} style={size} aria-hidden="true">
                {unit > 0 &&
                  format
                    .sheets(size)
                    .slice(0, 3)
                    .map((sheet, index) => (
                      <span key={index} data-layer={index}>
                        {sheet}
                        {index === 0 && <Opening active={format.busy} />}
                      </span>
                    ))
                    .reverse()}
              </span>
              <strong>{format.label}</strong>
              <small>{format.note}</small>
            </button>
          </li>
        );
      })}
      {more && (
        <li>
          <button
            type="button"
            {...more.data}
            className={join(styles.format, styles.more)}
            aria-label={`${more.label}, ${more.note}`}
            onClick={more.onOpen}
          >
            <span className={styles.outlines} style={{ "--u": unit || 1 } as CSSProperties} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <strong>{more.label}</strong>
            <small>{more.note}</small>
          </button>
        </li>
      )}
    </ul>
  );
}

/* ---------- Works ------------------------------------------------------------------------------------------------------ */

export interface WorkBox {
  width: number;
  height: number;
}

interface Row {
  from: number;
  to: number;
  scale: number;
  height: number;
}
/** Every work gets the same area, whatever its shape; a row then grows or shrinks until it fills the width. */
export function rowsOf(ratios: readonly number[], width: number, gap: number, square: number): Row[] {
  const rows: Row[] = [];
  const wide = ratios.map(ratio => square * Math.sqrt(ratio));
  const tall = ratios.map(ratio => square / Math.sqrt(ratio));
  const close = (from: number, to: number, scale: number) =>
    rows.push({ from, to, scale, height: Math.round(Math.max(...tall.slice(from, to)) * scale) });
  let from = 0;
  while (from < ratios.length) {
    let to = from;
    let sum = 0;
    let fit = Infinity;
    // One more work as long as the row would otherwise have to grow more than it has to shrink with it.
    while (to < ratios.length) {
      const next = (width - gap * (to - from)) / (sum + wide[to]);
      if (to > from && fit < 1 / Math.max(next, 0.01)) break;
      sum += wide[to];
      fit = next;
      to += 1;
      if (fit < 1) break;
    }
    // The last row is not stretched: it keeps the size of the row above it.
    const last = to === ratios.length && fit > 1;
    close(from, to, last ? Math.min(fit, rows.at(-1)?.scale ?? 1) : fit);
    from = to;
  }
  return rows;
}

/**
 * Works stand side by side on a common line with the same distance between them, each in its own shape, never cut and
 * never on a card.
 */
export function WorkGrid<Item>({
  label,
  items,
  itemKey,
  ratio,
  square = 232,
  className,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLUListElement>, "children"> &
  Data & {
    label: string;
    items: readonly Item[];
    itemKey: (item: Item) => string;
    /** Width divided by height. */
    ratio: (item: Item) => number;
    /** Edge of a square work; every other shape covers the same area. */
    square?: number;
    children: (item: Item, size: WorkBox) => ReactNode;
  }) {
  const list = useRef<HTMLUListElement>(null);
  const width = useWidth(list);
  const phone = width < 620;
  const gap = phone ? 18 : 30;
  const edge = phone ? Math.min(square, Math.max(140, width * 0.44)) : square;
  // Very narrow and very wide shapes keep a width their name fits below and a height one can recognise them by.
  const ratios = items.map(item => Math.min(3.2, Math.max(0.5, ratio(item))));
  const rows = width ? rowsOf(ratios, width, gap, edge) : [];
  return (
    <ul
      {...props}
      ref={list}
      className={join(styles.works, className)}
      aria-label={label}
      style={{ "--gap": `${gap}px` } as CSSProperties}
    >
      {rows.flatMap(row =>
        items.slice(row.from, row.to).map((item, index) => {
          const placeOf = (at: number) => Math.floor(edge * Math.sqrt(ratios[at]) * row.scale);
          const shape = ratios[row.from + index];
          const place = placeOf(row.from + index);
          const last = row.from + index === row.to - 1;
          // The line below the row ends with the page. What reaches beyond it would widen a phone's page.
          const rest = last
            ? width -
              ratios.slice(row.from, row.to).reduce((sum, _, at) => sum + placeOf(row.from + at) + (at ? gap : 0), 0)
            : 0;
          const size = fitInto({ width: place, height: (edge / Math.sqrt(shape)) * row.scale }, ratio(item), 1);
          return (
            <li
              key={itemKey(item)}
              data-last={last || undefined}
              style={
                {
                  "--place": `${row.height}px`,
                  ...(last ? { "--rest": `${Math.max(0, rest)}px` } : {}),
                  width: place,
                } as CSSProperties
              }
            >
              {children(item, size)}
            </li>
          );
        }),
      )}
    </ul>
  );
}

/** The largest size of a shape inside a place. */
export function fitInto(box: WorkBox, width: number, height: number): WorkBox {
  const scale = Math.min(box.width / width, box.height / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function WorkCard({
  name,
  meta,
  hint,
  openLabel,
  size,
  opening,
  transitionName,
  onOpen,
  onNear,
  menu,
  menuLabel,
  badge,
  title,
  pages = 1,
  page = 0,
  onPage,
  data,
  children,
}: {
  name: string;
  meta?: ReactNode;
  /** A second line below, for example who is waiting for what. */
  hint?: ReactNode;
  openLabel: string;
  size: WorkBox;
  /** It takes a moment: a ring on the work itself. */
  opening?: boolean;
  /** The same name as the page in the workroom, so the picture grows into it. */
  transitionName?: string;
  onOpen: () => void;
  /** The pointer is on it or it has the focus: time to load it. */
  onNear?: () => void;
  /** Entries of the menu (admin-kit.tsx, MenuItem). */
  menu?: ReactNode;
  menuLabel?: string;
  /** On the picture: length of a video, number of slides. */
  badge?: ReactNode;
  /** Shown by the browser beside the pointer: what the work is for. */
  title?: string;
  /** Works with several pages: moving the pointer across the picture leafs through them. */
  pages?: number;
  page?: number;
  onPage?: (page: number) => void;
  data?: Data;
  children: ReactNode;
}) {
  const paper = (
    <span className={styles.paper} style={size}>
      {children}
      {badge && <span className={styles.badge}>{badge}</span>}
      {pages > 1 && onPage && (
        <span className={styles.leaves}>
          {Array.from({ length: Math.min(pages, 12) }, (_, index) => (
            <i key={index} data-on={index === page || undefined} />
          ))}
        </span>
      )}
      <Opening active={opening} />
    </span>
  );
  return (
    <div className={styles.work} onPointerEnter={onNear} onFocusCapture={onNear}>
      <button
        type="button"
        {...data}
        className={styles.open}
        aria-label={openLabel}
        aria-busy={opening || undefined}
        title={title}
        onClick={onOpen}
        onPointerMove={
          pages > 1 && onPage
            ? event => {
                if (event.pointerType !== "mouse") return;
                const at = (event.clientX - event.currentTarget.getBoundingClientRect().left) / size.width;
                const next = Math.max(0, Math.min(pages - 1, Math.floor(at * Math.min(pages, 12))));
                if (next !== page) onPage(next);
              }
            : undefined
        }
        onPointerLeave={pages > 1 && onPage ? () => onPage(0) : undefined}
      >
        <span className={styles.place} aria-hidden="true">
          {transitionName ? (
            <ViewTransition name={transitionName} share="studio-work" default="none">
              {paper}
            </ViewTransition>
          ) : (
            paper
          )}
        </span>
      </button>
      <div className={styles.caption}>
        <span>
          <strong title={name}>{name}</strong>
          {meta && <small>{meta}</small>}
          {hint && <small>{hint}</small>}
        </span>
        {menu && (
          <Menu label={menuLabel ?? name} align="end">
            {menu}
          </Menu>
        )}
      </div>
    </div>
  );
}

/** Shows itself only when opening takes longer than a blink. */
function Opening({ active }: { active?: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) {
      setShown(false);
      return;
    }
    const timer = setTimeout(() => setShown(true), 180);
    return () => clearTimeout(timer);
  }, [active]);
  return shown ? (
    <span className={styles.opening}>
      <LoaderCircle size={26} strokeWidth={1.75} className="cms-spin" />
    </span>
  ) : null;
}

/** Heading of the works with their filter and search. */
export function StartSection({
  title,
  children,
  end,
  ...props
}: HTMLAttributes<HTMLElement> & Data & { title: string; end?: ReactNode }) {
  return (
    <section {...props} className={join(styles.section, props.className)}>
      <div className={styles.sectionHead}>
        <h2>{title}</h2>
        {end}
      </div>
      {children}
    </section>
  );
}
