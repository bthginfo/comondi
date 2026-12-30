"use client";

import { useContext, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, ChevronDown, GripVertical, Plus, Trash2, TriangleAlert } from "lucide-react";
import type { NavItem } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Menu, MenuItem, MenuLine } from "../admin-kit";
import { CanvasLinkDialog } from "../link-picker";
import { SourcesContext } from "../link-sources";
import { useSortable } from "../sortable";
import { MoreMenu } from "./area";
import { insertedAt, linkName, linkRows, linkTarget, movedLinks, type LinkGroup, type LinkRow } from "./link-order";
import styles from "./link-list.module.css";

/*
 * Stored links have no id. A row keeps its key while it is written, moved, removed and brought back, because the key
 * goes with the object; after saving, when every object is new, the row at the same place keeps it.
 */
const known = new WeakMap<NavItem, string>();
let serial = 0;
function keep(before: NavItem, after: NavItem) {
  const key = known.get(before);
  if (key) known.set(after, key);
  return after;
}
const keyOf = (link: NavItem) => known.get(link) ?? "";
function useKeys(links: readonly NavItem[]) {
  const last = useRef<string[]>([]);
  const own = new Set(links.map(link => known.get(link)));
  const used = new Set<string>();
  const keys = links.map((link, index) => {
    let key = known.get(link);
    if (!key || used.has(key)) {
      const before = last.current[index];
      key = before && !own.has(before) && !used.has(before) ? before : `link-${++serial}`;
      known.set(link, key);
    }
    used.add(key);
    return key;
  });
  useEffect(() => {
    last.current = keys;
  });
}

/** Beyond this many the pages are looked for in the dialog instead of a menu. */
const OFFERED = 9;

/**
 * Links in their order, one row each: the name to write in, and quietly beside it where the link leads. The same list
 * holds the menu, the legal links and the columns at the lower end, whose headings are rows among their links.
 */
export function LinkList({
  label,
  groups,
  headings = false,
  closed,
  onToggle,
  fieldOf,
  noteOf,
  addLabel,
  max,
  onChange,
  onRemoved,
}: {
  label: string;
  /** One group for a plain list. */
  groups: readonly LinkGroup[];
  headings?: boolean;
  closed?: ReadonlySet<string>;
  onToggle?: (group: string) => void;
  /** The name a row is found by from the preview and the search. */
  fieldOf: (group: number, link?: number) => string;
  /** What the website makes of a link apart from its place in the list. */
  noteOf?: (link: NavItem) => string | undefined;
  addLabel: string;
  /** Links a group may hold. */
  max: number;
  /** Gets the change instead of the result, so that nothing written meanwhile is lost. */
  onChange: (change: (groups: readonly LinkGroup[]) => LinkGroup[]) => void;
  onRemoved: (text: string, undo: () => void) => void;
}) {
  const { t } = useAdminLanguage();
  const sources = useContext(SourcesContext);
  const list = useRef<HTMLUListElement>(null);
  useKeys(groups.flatMap(group => group.links));
  const shape = { headings, closed };
  const rows = linkRows(groups, keyOf, shape);
  const nameOf = (row?: LinkRow) =>
    (row && (row.link === undefined ? groups[row.group].title : groups[row.group].links[row.link].label).trim()) ||
    t("ohne Namen");
  /** The target being chosen: of a row, or of a new link at the end of a group. */
  const [choosing, setChoosing] = useState<{ key: string } | { group: number } | null>(null);
  const stepping = useRef(false);

  function move(key: string, to: number, step?: 1 | -1) {
    onChange(now => movedLinks(now, linkRows(now, keyOf, shape), key, to, shape, step));
  }
  useSortable(list, {
    ids: rows.map(row => row.key),
    name: id => nameOf(rows.find(row => row.key === id)),
    onMove: (id, index) => {
      const from = rows.findIndex(row => row.key === id);
      move(id, index, stepping.current ? (index > from ? 1 : -1) : undefined);
      stepping.current = false;
    },
    gripOnly: true,
    t,
  });

  // A new row gets the cursor: its name is there already and only waits to be typed over.
  const fresh = useRef<string | null>(null);
  useEffect(() => {
    if (!fresh.current) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-sort-id="${CSS.escape(fresh.current)}"]`);
    if (!row) return;
    fresh.current = null;
    row.scrollIntoView({ block: "nearest" });
    // On a phone the keyboard would hide the list for a name that is right most of the time.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const input = row.querySelector("input");
    input?.focus({ preventScroll: true });
    input?.select();
  });
  function add(group: number, href: string) {
    if (!href) return;
    const link: NavItem = { label: linkName(href, sources), href };
    const key = `link-${++serial}`;
    known.set(link, key);
    fresh.current = key;
    onChange(now => now.map((entry, index) => (index === group ? { ...entry, links: [...entry.links, link] } : entry)));
  }
  const write = (key: string, change: Partial<NavItem>) =>
    onChange(now =>
      now.map(group =>
        group.links.some(link => keyOf(link) === key)
          ? {
              ...group,
              links: group.links.map(link => (keyOf(link) === key ? keep(link, { ...link, ...change }) : link)),
            }
          : group,
      ),
    );
  function remove(row: LinkRow) {
    const text = t("„{p1}“ ist entfernt.", { p1: nameOf(row) });
    const group = groups[row.group];
    if (row.link === undefined) {
      onChange(now => now.filter(entry => entry.id !== group.id));
      onRemoved(text, () => onChange(now => insertedAt(now, Math.min(row.group, now.length), group)));
      return;
    }
    const link = group.links[row.link];
    const at = row.link;
    onChange(now => now.map(entry => ({ ...entry, links: entry.links.filter(item => keyOf(item) !== row.key) })));
    onRemoved(text, () =>
      onChange(now => {
        // Its column may be gone meanwhile; then the link goes to the first one.
        const home = now.some(entry => entry.id === group.id) ? group.id : now[0]?.id;
        return now.map(entry =>
          entry.id === home
            ? { ...entry, links: insertedAt(entry.links, Math.min(at, entry.links.length), link) }
            : entry,
        );
      }),
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.altKey || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
    const step = event.key === "ArrowDown" || event.key === "Enter" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const inputs = [...(list.current?.querySelectorAll<HTMLInputElement>("input") ?? [])];
    inputs[inputs.indexOf(event.target) + step]?.focus();
  }

  const row = (entry: LinkRow, index: number) => {
    const group = groups[entry.group];
    const link = entry.link === undefined ? undefined : group.links[entry.link];
    const name = nameOf(entry);
    const field = fieldOf(entry.group, entry.link);
    const target = link && linkTarget(link.href, sources, t);
    const open = !closed?.has(group.id);
    const count = group.links.length;
    return (
      <li
        key={entry.key}
        className={styles.row}
        data-sort-id={entry.key}
        data-place={field}
        data-heading={link ? undefined : ""}
        data-indent={headings && link ? "" : undefined}
      >
        <button
          type="button"
          tabIndex={-1}
          className={styles.grip}
          data-sort-grip=""
          title={t("Ziehen oder Alt + Pfeiltaste")}
          aria-label={t("„{p1}“ verschieben", { p1: name })}
        >
          <GripVertical size={16} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <input
          className={styles.name}
          data-setting={field}
          autoComplete="off"
          aria-label={link ? t("Name des Links") : t("Überschrift der Spalte")}
          placeholder={link ? t("Name fehlt") : t("Ohne Überschrift")}
          value={link ? link.label : group.title}
          onChange={event =>
            link
              ? write(entry.key, { label: event.target.value })
              : onChange(now => now.map(item => (item.id === group.id ? { ...item, title: event.target.value } : item)))
          }
        />
        {link ? (
          <button
            type="button"
            className={styles.target}
            data-missing={target ? undefined : ""}
            aria-haspopup="dialog"
            aria-label={
              target
                ? t("Ziel von „{p1}“: {p2}. Ändern", { p1: name, p2: target.text })
                : t("Ziel für „{p1}“ wählen", { p1: name })
            }
            title={target?.warning}
            onClick={() => setChoosing({ key: entry.key })}
          >
            {target?.warning && <TriangleAlert size={15} strokeWidth={1.8} aria-hidden="true" />}
            <span>{target ? [target.text, link && noteOf?.(link)].filter(Boolean).join(", ") : t("Ziel wählen")}</span>
          </button>
        ) : (
          <button
            type="button"
            className={styles.target}
            aria-expanded={open}
            aria-label={t("Links der Spalte „{p1}“", { p1: name })}
            onClick={() => onToggle?.(group.id)}
          >
            <span>{count === 1 ? t("1 Link") : t("{n} Links", { n: count })}</span>
            <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
        )}
        <MoreMenu
          label={t("Mehr zu „{p1}“", { p1: name })}
          items={
            link
              ? [
                  {
                    label: t("Nach oben"),
                    icon: ArrowUp,
                    disabled: index === (headings ? 1 : 0),
                    onSelect: () => move(entry.key, index - 1),
                  },
                  {
                    label: t("Nach unten"),
                    icon: ArrowDown,
                    disabled: index === rows.length - 1,
                    onSelect: () => move(entry.key, index + 1),
                  },
                  { label: t("Entfernen"), icon: Trash2, danger: true, separated: true, onSelect: () => remove(entry) },
                ]
              : [
                  {
                    label: t("Spalte nach vorn"),
                    icon: ArrowUp,
                    disabled: entry.group === 0,
                    onSelect: () => move(entry.key, index - 1, -1),
                  },
                  {
                    label: t("Spalte nach hinten"),
                    icon: ArrowDown,
                    disabled: entry.group === groups.length - 1,
                    onSelect: () => move(entry.key, index + 1, 1),
                  },
                  {
                    label: t("Spalte entfernen"),
                    icon: Trash2,
                    danger: true,
                    separated: true,
                    onSelect: () => remove(entry),
                  },
                ]
          }
        />
      </li>
    );
  };
  const addRow = (index: number) => {
    const group = groups[index];
    const there = new Set(group.links.map(link => link.href.replace(/\/$/, "")));
    const pages = sources.pages.filter(
      page => !page.id.startsWith("post-") && !there.has(page.href.replace(/\/$/, "")),
    );
    const full = group.links.length >= max;
    const text = (
      <>
        <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
        {addLabel}
      </>
    );
    return (
      <li key={`${group.id}/add`} className={styles.add} data-indent={headings ? "" : undefined}>
        {full ? (
          <p>{t("Mehr als {n} Links passen hier nicht.", { n: max })}</p>
        ) : pages.length && pages.length <= OFFERED ? (
          <Menu
            label={headings ? `${addLabel}, ${group.title || t("ohne Namen")}` : addLabel}
            className={styles.addButton}
            trigger={text}
          >
            {pages.map(page => (
              <MenuItem key={page.id} onSelect={() => add(index, page.href)}>
                {page.title}
              </MenuItem>
            ))}
            <MenuLine />
            <MenuItem onSelect={() => setChoosing({ group: index })}>{t("Anderes Ziel …")}</MenuItem>
          </Menu>
        ) : (
          <button type="button" className={styles.addButton} onClick={() => setChoosing({ group: index })}>
            {text}
          </button>
        )}
      </li>
    );
  };
  const chosen =
    choosing && "key" in choosing
      ? groups.flatMap(group => group.links).find(link => keyOf(link) === choosing.key)
      : undefined;
  return (
    <>
      <ul
        ref={list}
        className={styles.list}
        aria-label={label}
        onKeyDownCapture={event => {
          stepping.current = event.altKey;
        }}
        onKeyDown={onKeyDown}
      >
        {rows.map((entry, index) => {
          const last = rows[index + 1]?.group !== entry.group;
          const open = !headings || !closed?.has(groups[entry.group].id);
          return last && open ? [row(entry, index), addRow(entry.group)] : row(entry, index);
        })}
        {!headings && !groups[0].links.length && addRow(0)}
      </ul>
      {choosing && (
        <CanvasLinkDialog
          value={chosen?.href ?? ""}
          onClose={() => setChoosing(null)}
          onSelect={href => {
            if ("key" in choosing) write(choosing.key, { href });
            else add(choosing.group, href);
            setChoosing(null);
          }}
        />
      )}
    </>
  );
}
