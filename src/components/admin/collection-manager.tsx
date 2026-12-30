"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { collectionLines } from "@/lib/collection-editing";
import { useAdminLanguage } from "./admin-language";
import { Field, SearchField, Textarea } from "./admin-ui";
import { useSortable } from "./sortable";
import styles from "./collection-manager.module.css";

/**
 * The entries of a section as a list: a small picture or symbol, the whole name, and one press opens the entry in
 * place. The order changes by pulling, with the keys on the grip, or with the arrows inside the open entry.
 */
type CollectionEntry = { id: string; title: string; search?: string; picture?: ReactNode };
type Props = {
  title: string;
  /** What is special about these entries; nothing for a plain list. */
  note?: string;
  entries: readonly CollectionEntry[];
  selected?: string;
  focusRequest?: { itemId?: string };
  max?: number;
  min?: number;
  quickAdd?: boolean;
  onAdd: (titles?: readonly string[]) => string | undefined;
  onMove: (id: string, target: string) => void;
  onDuplicate: (id: string) => string | undefined;
  onRemove: (id: string) => void;
  children: (id: string, index: number) => ReactNode;
};
type Focus = { id: string; on: "field" | "row" | "up" | "down" };

export function CollectionManager({
  title,
  note,
  entries,
  selected,
  focusRequest,
  min = 0,
  max = 150,
  quickAdd = true,
  onAdd,
  onMove,
  onDuplicate,
  onRemove,
  children,
}: Props) {
  const { t } = useAdminLanguage();
  const uid = useId();
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const focus = useRef<Focus | null>(null);
  const [open, setOpen] = useState<string | undefined>(selected);
  const [query, setQuery] = useState("");
  const [batch, setBatch] = useState(false);
  const [lines, setLines] = useState("");
  const [notice, setNotice] = useState("");
  const q = query.trim().toLocaleLowerCase();
  const visible = q
    ? entries.filter(item => (item.title + " " + (item.search ?? "")).toLocaleLowerCase().includes(q))
    : entries;
  const remaining = Math.max(0, max - entries.length);
  const draft = collectionLines(lines);
  const validBatch = draft.length > 0 && draft.length <= remaining && draft.every(line => line.length <= 300);
  const nameOf = (item: CollectionEntry, index: number) => item.title || t("Eintrag {p1}", { p1: String(index + 1) });

  useSortable(list, {
    ids: entries.map(item => item.id),
    name: id => {
      const index = entries.findIndex(item => item.id === id);
      return index < 0 ? "" : nameOf(entries[index], index);
    },
    onMove: (id, index) => onMove(id, entries[index].id),
    disabled: Boolean(q),
    t,
  });
  useEffect(() => {
    if (selected) setOpen(selected);
  }, [selected]);
  useEffect(() => {
    if (!focusRequest?.itemId) return;
    setQuery("");
    setOpen(focusRequest.itemId);
    focus.current = { id: focusRequest.itemId, on: "field" };
  }, [focusRequest]);
  useEffect(() => {
    const job = focus.current;
    if (!job || !root.current) return;
    const row = root.current.querySelector<HTMLElement>(`[data-collection-entry="${CSS.escape(job.id)}"]`);
    const target =
      (job.on === "field"
        ? row?.querySelector<HTMLElement>("[data-collection-title]:not([disabled])")
        : job.on === "row"
          ? undefined
          : (row?.querySelector<HTMLElement>(`[data-act="${job.on}"]:not(:disabled)`) ??
            row?.querySelector<HTMLElement>("[data-act]:not(:disabled)"))) ??
      row?.querySelector<HTMLElement>("[data-collection-toggle]");
    if (target) {
      focus.current = null;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
    }
  }, [entries, open]);

  function showNew(id: string | undefined) {
    if (!id) return;
    setQuery("");
    setOpen(id);
    focus.current = { id, on: "field" };
    setNotice(t("Eintrag hinzugefügt."));
  }
  function step(id: string, target: string, on: "up" | "down") {
    focus.current = { id, on };
    onMove(id, target);
    setNotice(t("Reihenfolge geändert."));
  }
  function remove(id: string, index: number) {
    const next = entries[index + 1]?.id ?? entries[index - 1]?.id;
    if (next) focus.current = { id: next, on: "row" };
    else root.current?.querySelector<HTMLButtonElement>("[data-collection-add]")?.focus({ preventScroll: true });
    setOpen(previous => (previous === id ? undefined : previous));
    onRemove(id);
    setNotice(t("Eintrag entfernt. Mit Rückgängig wiederherstellen."));
  }

  return (
    <section ref={root} className={styles.list} aria-labelledby={uid}>
      <h3 id={uid}>
        {title}
        {entries.length > 0 && <span>{entries.length}</span>}
      </h3>
      {note && <p className={styles.note}>{note}</p>}
      {(entries.length > 5 || query) && (
        <SearchField
          value={query}
          onChange={setQuery}
          label={t("Einträge finden")}
          placeholder={t("Einträge finden")}
        />
      )}
      {visible.length > 0 && (
        <ol ref={list} className={styles.rows}>
          {visible.map(item => {
            const index = entries.indexOf(item);
            const expanded = open === item.id;
            const label = nameOf(item, index);
            const entryId = uid + "-" + item.id;
            return (
              <li key={item.id} data-collection-entry={item.id} data-open={expanded || undefined}>
                <div className={styles.row} data-sort-id={item.id}>
                  <button
                    type="button"
                    className={styles.toggle}
                    data-collection-toggle=""
                    data-sort-body=""
                    aria-expanded={expanded}
                    aria-controls={expanded ? entryId : undefined}
                    onClick={() => setOpen(expanded ? undefined : item.id)}
                  >
                    <span className={styles.picture} aria-hidden="true">
                      {item.picture ?? index + 1}
                    </span>
                    <span className={styles.name} data-empty={item.title ? undefined : ""}>
                      {label}
                    </span>
                    <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  {entries.length > 1 && !q && (
                    <button
                      type="button"
                      className={styles.grip}
                      data-sort-grip=""
                      title={t("Ziehen zum Verschieben")}
                      aria-label={t(
                        "„{p1}“ verschieben. Leertaste nimmt auf, Pfeiltasten bewegen, Leertaste legt ab.",
                        { p1: label },
                      )}
                    >
                      <GripVertical size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
                {expanded && (
                  <div id={entryId} className={styles.entry}>
                    {children(item.id, index)}
                    <div className={styles.actions} role="group" aria-label={label}>
                      <button
                        type="button"
                        data-act="up"
                        title={t("Nach oben")}
                        aria-label={t("Eintrag nach oben verschieben")}
                        disabled={Boolean(q) || index === 0}
                        onClick={() => step(item.id, entries[index - 1].id, "up")}
                      >
                        <ArrowUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-act="down"
                        title={t("Nach unten")}
                        aria-label={t("Eintrag nach unten verschieben")}
                        disabled={Boolean(q) || index === entries.length - 1}
                        onClick={() => step(item.id, entries[index + 1].id, "down")}
                      >
                        <ArrowDown size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-first=""
                        aria-label={t("Eintrag verdoppeln")}
                        disabled={!remaining}
                        onClick={() => showNew(onDuplicate(item.id))}
                      >
                        <Copy size={15} aria-hidden="true" />
                        {t("Verdoppeln")}
                      </button>
                      <button
                        type="button"
                        data-tone="danger"
                        aria-label={t("Eintrag löschen")}
                        disabled={entries.length <= min}
                        onClick={() => remove(item.id, index)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        {t("Löschen")}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {q && !visible.length && <p className={styles.note}>{t("Keine passenden Einträge.")}</p>}
      <div className={styles.adds}>
        <button
          type="button"
          className={styles.add}
          data-collection-add=""
          disabled={!remaining}
          onClick={() => showNew(onAdd())}
        >
          <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
          {remaining ? t("Eintrag hinzufügen") : t("Die maximale Anzahl ist erreicht.")}
        </button>
        {quickAdd && remaining > 1 && !batch && (
          <button type="button" className={styles.add} data-quiet="" onClick={() => setBatch(true)}>
            {t("Mehrere auf einmal")}
          </button>
        )}
        {quickAdd && remaining > 1 && batch && (
          <div className={styles.batch}>
            <Field label={t("Ein Titel pro Zeile")}>
              <Textarea value={lines} rows={4} maxLength={50000} onChange={event => setLines(event.target.value)} />
            </Field>
            {draft.length > remaining && <p className={styles.note}>{t("Zu viele Zeilen für diesen Abschnitt.")}</p>}
            {draft.some(line => line.length > 300) && (
              <p className={styles.note}>{t("Titel dürfen höchstens 300 Zeichen haben.")}</p>
            )}
            <button
              type="button"
              className={styles.add}
              disabled={!validBatch}
              onClick={() => {
                if (!validBatch) return;
                showNew(onAdd(draft));
                setLines("");
                setBatch(false);
              }}
            >
              <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
              {t("Einträge übernehmen")} {draft.length || ""}
            </button>
          </div>
        )}
      </div>
      <p className={styles.status} role="status">
        {notice}
      </p>
    </section>
  );
}
