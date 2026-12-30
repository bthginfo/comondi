"use client";

import { memo, useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { Ellipsis, Eye, EyeOff, GripVertical, Plus, Star } from "lucide-react";
import type { MenuCategory, MenuItem } from "@/lib/restaurant-menu/model";
import { useAdminLanguage } from "../admin-language";
import { MoreMenu } from "../area/area";
import paper from "../area/post-paper.module.css";
import { BusinessNumberInput } from "../business-number-input";
import { useSortable } from "../sortable";
import { holdOpen } from "./hold-open";
import { cardRows, LIMIT, movedRow, patchedCategory, patchedItem } from "./menu-order";
import { iconOf, signsOf, type Signs } from "./menu-signs";
import styles from "./menu-paper.module.css";

export type WriteCard = (change: (categories: MenuCategory[]) => MenuCategory[]) => void;
/** What the server understands as "no price" and what it refuses, from what a money field gives. */
export const storedCents = (cents: number | undefined) =>
  cents === undefined ? null : Number.isNaN(cents) ? -1 : cents;

/** Text that is as high as what stands in it, without measuring: an invisible copy behind it holds the height. */
function Line({
  value,
  label,
  placeholder,
  max,
  field,
  className,
  onChange,
}: {
  value: string;
  label: string;
  placeholder?: string;
  max: number;
  field?: string;
  className?: string;
  onChange: (value: string) => void;
}) {
  return (
    <span className={`${styles.line} ${className ?? ""}`} data-value={value || placeholder}>
      <textarea
        rows={1}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        maxLength={max}
        data-field={field}
        onChange={event => onChange(event.target.value.replace(/\s*\n\s*/g, " "))}
      />
    </span>
  );
}

const DishRow = memo(function DishRow({
  item,
  open,
  noting,
  write,
  onOpen,
}: {
  item: MenuItem;
  open: boolean;
  noting?: Signs;
  write: WriteCard;
  onOpen: (id: string) => void;
}) {
  const { t } = useAdminLanguage();
  const name = item.name.trim() || t("Eintrag ohne Namen");
  const change = (values: Partial<MenuItem>) => write(now => patchedItem(now, item.id, values));
  const signs = signsOf(item.details, noting);
  const wrong = item.prices.some(price => price.cents === -1);
  return (
    <li
      className={styles.dish}
      data-help="menu-item"
      data-sort-id={item.id}
      data-off={!item.visible || undefined}
      data-open={open || undefined}
    >
      <button type="button" className={styles.grip} data-sort-grip="" aria-label={t("{p1} verschieben", { p1: name })}>
        <GripVertical size={17} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <div className={styles.text}>
        <span className={styles.name}>
          {item.featured && <Star size={15} fill="currentColor" strokeWidth={0} aria-label={t("Empfehlung")} />}
          <Line
            value={item.name}
            label={t("Name")}
            placeholder={t("Name")}
            max={120}
            field="name"
            onChange={value => change({ name: value })}
          />
        </span>
        <Line
          className={styles.about}
          value={item.description}
          label={t("Beschreibung von {p1}", { p1: name })}
          placeholder={t("Beschreibung")}
          max={500}
          onChange={value => change({ description: value })}
        />
        {item.details && (
          <button
            type="button"
            className={styles.signs}
            aria-label={t("Kennzeichen ändern: {p1}", { p1: item.details })}
            onClick={() => onOpen(item.id)}
          >
            {signs.letters.map(letter => (
              <b key={letter}>{letter}</b>
            ))}
            {signs.words.map(word => {
              const Icon = iconOf(word);
              return (
                <span key={word}>
                  {Icon && <Icon size={13} strokeWidth={2} aria-hidden="true" />}
                  {word}
                </span>
              );
            })}
            {signs.rest && <span>{signs.rest}</span>}
          </button>
        )}
        {wrong && (
          <p className={styles.wrong} role="alert">
            {t("Bitte einen Eurobetrag eingeben, zum Beispiel 12,50.")}
          </p>
        )}
      </div>
      <div className={styles.prices}>
        {item.prices.map(price => (
          <label key={price.id} data-field="price">
            {price.label && <span>{price.label}</span>}
            <BusinessNumberInput
              optional
              money
              min={0}
              max={1000000}
              label={price.label ? t("Preis für {p1}", { p1: price.label }) : t("Preis in Euro")}
              value={price.cents ?? undefined}
              onChange={cents =>
                change({
                  prices: item.prices.map(entry =>
                    entry.id === price.id ? { ...entry, cents: storedCents(cents) } : entry,
                  ),
                })
              }
            />
            <em aria-hidden="true">€</em>
          </label>
        ))}
      </div>
      <div className={styles.actions}>
        {item.visible ? (
          <button
            type="button"
            className="cms-icon-button"
            aria-label={t("{p1} ist heute aus", { p1: name })}
            title={t("Heute aus")}
            onClick={() => change({ visible: false })}
          >
            <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className={styles.back}
            aria-label={t("Heute aus, {p1} wieder anbieten", { p1: name })}
            onClick={() => change({ visible: true })}
          >
            <EyeOff size={15} strokeWidth={1.9} aria-hidden="true" />
            {t("Heute aus")}
          </button>
        )}
        <button
          type="button"
          className="cms-icon-button"
          aria-label={t("Mehr zu {p1}", { p1: name })}
          aria-expanded={open}
          onClick={() => onOpen(item.id)}
        >
          <Ellipsis size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
});

/**
 * The card of the house in the face and colours of the website, and the place to write it: a click into a name, a
 * line or a price is enough. Enter goes to the same place in the next line, after the last one a new entry begins.
 */
export function MenuPaper({
  categories,
  shown,
  look,
  open,
  noting,
  full,
  sorting,
  write,
  onOpen,
  onAdd,
  onAddCategory,
  onRemoveCategory,
}: {
  categories: readonly MenuCategory[];
  /** The entries a search has found; without one, all of them. */
  shown?: ReadonlySet<string>;
  look: CSSProperties;
  open?: string;
  /** While somebody writes the note of the open entry: the signs it had before. */
  noting?: Signs;
  /** The card holds as many entries as it can. */
  full: boolean;
  sorting: boolean;
  write: WriteCard;
  onOpen: (id: string) => void;
  onAdd: (categoryId: string) => void;
  onAddCategory: () => void;
  onRemoveCategory: (category: MenuCategory) => void;
}) {
  const { t } = useAdminLanguage();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => (root.current ? holdOpen(root.current, "[data-sort-id]:focus-within") : undefined), []);
  const nameOf = (id: string) =>
    categories.find(category => category.id === id)?.name.trim() ||
    categories
      .flatMap(category => category.items)
      .find(item => item.id === id)
      ?.name.trim() ||
    t("ohne Namen");
  useSortable(root, {
    ids: cardRows(categories),
    name: nameOf,
    onMove: (id, index) => write(now => movedRow(now, id, index)),
    gripOnly: true,
    disabled: !sorting,
    t,
  });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (event.altKey || event.nativeEvent.isComposing || !/^(TEXTAREA|INPUT)$/.test(target.tagName)) return;
    if (event.key !== "Enter" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const price = target.closest('[data-field="price"]');
    const field = price ? "price" : target.dataset.field;
    if (!field) {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    const all = [
      ...root.current!.querySelectorAll<HTMLElement>(
        field === "price" ? '[data-field="price"] input' : `[data-field="${field}"]`,
      ),
    ];
    const at = all.indexOf(target);
    const section = target.closest<HTMLElement>("[data-category]");
    const last = field !== "heading" && !all.slice(at + 1).some(other => section?.contains(other));
    event.preventDefault();
    if (event.key === "Enter" && last && section) return onAdd(section.dataset.category!);
    const next = all[at + (event.key === "ArrowUp" ? -1 : 1)] as HTMLInputElement | HTMLTextAreaElement | undefined;
    next?.focus();
    next?.select();
  }

  return (
    <div ref={root} className={`${paper.paper} ${styles.card}`} style={look} onKeyDown={onKeyDown}>
      {categories.map((category, index) => {
        const name = category.name.trim() || t("Rubrik ohne Namen");
        const items = shown ? category.items.filter(item => shown.has(item.id)) : category.items;
        if (shown && !items.length) return null;
        const step = (offset: number) =>
          write(now => {
            const next = [...now];
            const from = next.findIndex(entry => entry.id === category.id);
            const to = from + offset;
            if (to >= 0 && to < next.length) [next[from], next[to]] = [next[to], next[from]];
            return next;
          });
        return (
          <section
            key={category.id}
            className={styles.category}
            data-category={category.id}
            data-off={!category.visible || undefined}
            aria-label={name}
          >
            <header data-sort-id={category.id}>
              <span className={`${paper.heading} ${styles.heading}`} data-help="menu-category-name">
                <Line
                  value={category.name}
                  label={t("Name der Rubrik")}
                  placeholder={t("Name der Rubrik")}
                  max={120}
                  field="heading"
                  onChange={value => write(now => patchedCategory(now, category.id, { name: value }))}
                />
              </span>
              <span className={styles.actions}>
                {!category.visible && (
                  <button
                    type="button"
                    className={styles.back}
                    aria-label={t("Ausgeblendet, {p1} wieder zeigen", { p1: name })}
                    onClick={() => write(now => patchedCategory(now, category.id, { visible: true }))}
                  >
                    <EyeOff size={15} strokeWidth={1.9} aria-hidden="true" />
                    {t("Ausgeblendet")}
                  </button>
                )}
                <MoreMenu
                  label={t("Mehr zu {p1}", { p1: name })}
                  items={[
                    {
                      label: category.visible ? t("Ganze Rubrik ausblenden") : t("Rubrik wieder zeigen"),
                      icon: category.visible ? EyeOff : Eye,
                      onSelect: () => write(now => patchedCategory(now, category.id, { visible: !category.visible })),
                    },
                    { label: t("Nach oben"), onSelect: () => step(-1), disabled: index === 0 },
                    { label: t("Nach unten"), onSelect: () => step(1), disabled: index === categories.length - 1 },
                    {
                      label: t("Rubrik entfernen"),
                      danger: true,
                      separated: true,
                      onSelect: () => onRemoveCategory(category),
                    },
                  ]}
                />
              </span>
              <Line
                className={styles.intro}
                value={category.description}
                label={t("Satz unter {p1}", { p1: name })}
                placeholder={t("Satz unter der Überschrift")}
                max={500}
                onChange={value => write(now => patchedCategory(now, category.id, { description: value }))}
              />
            </header>
            <ul>
              {items.map(item => (
                <DishRow
                  key={item.id}
                  item={item}
                  open={open === item.id}
                  noting={open === item.id ? noting : undefined}
                  write={write}
                  onOpen={onOpen}
                />
              ))}
            </ul>
            {!shown && (
              <button
                type="button"
                className={styles.add}
                data-help="menu-add-item"
                disabled={full || category.items.length >= LIMIT.items}
                onClick={() => onAdd(category.id)}
              >
                <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
                {category.items.length ? t("Noch ein Eintrag") : t("Erster Eintrag")}
              </button>
            )}
          </section>
        );
      })}
      {!shown && categories.length < LIMIT.categories && (
        <button type="button" className={styles.more} onClick={onAddCategory}>
          <Plus size={18} strokeWidth={1.9} aria-hidden="true" />
          {t("Neue Rubrik")}
        </button>
      )}
    </div>
  );
}
