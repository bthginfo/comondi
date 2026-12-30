"use client";

import { useEffect } from "react";
import { Copy, Plus, Trash2, X } from "lucide-react";
import type { MenuCategory, MenuItem } from "@/lib/restaurant-menu/model";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, IconButton, Input, newId, Select, Toggle } from "../admin-ui";
import { BusinessNumberInput } from "../business-number-input";
import { LIMIT, patchedItem } from "./menu-order";
import { storedCents, type WriteCard } from "./menu-paper";
import { ALLERGENS, hasSign, noteLine, SIGNS, signsOf, signText, withoutSign, type Signs } from "./menu-signs";
import styles from "./menu-item-panel.module.css";

/** What an entry needs less often than its name and its price. Every change stands on the card at once. */
export function MenuItemPanel({
  item,
  category,
  categories,
  full,
  noting,
  write,
  onNoting,
  onDuplicate,
  onRemove,
}: {
  item: MenuItem;
  category: MenuCategory;
  categories: readonly MenuCategory[];
  full: boolean;
  /** The signs from the moment the note was entered, as long as somebody writes in it. */
  noting?: Signs;
  write: WriteCard;
  onNoting: (signs?: Signs) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const { t } = useAdminLanguage();
  const change = (values: Partial<MenuItem>) => write(now => patchedItem(now, item.id, values));
  const signs = signsOf(item.details, noting);
  const sign = (values: Partial<Signs>) => {
    const next = { ...signs, ...values };
    if (noting) onNoting(next);
    change({ details: noteLine(next, next.rest) });
  };
  useEffect(() => () => onNoting(), [onNoting]);
  const index = category.items.findIndex(entry => entry.id === item.id);
  const step = (offset: number) =>
    write(now =>
      now.map(entry => {
        if (entry.id !== category.id) return entry;
        const items = [...entry.items];
        const from = items.findIndex(other => other.id === item.id);
        const to = from + offset;
        if (to >= 0 && to < items.length) [items[from], items[to]] = [items[to], items[from]];
        return { ...entry, items };
      }),
    );
  return (
    <div className={styles.panel}>
      <section>
        <h3>{item.prices.length > 1 ? t("Größen und Preise") : t("Preis")}</h3>
        {item.prices.map((price, at) => (
          <div key={price.id} className={styles.price}>
            <Input
              aria-label={t("Größe oder Portion")}
              placeholder={at ? t("Größe, zum Beispiel groß") : t("Größe, zum Beispiel 0,2 l")}
              value={price.label}
              maxLength={60}
              onChange={event =>
                change({
                  prices: item.prices.map(entry =>
                    entry.id === price.id ? { ...entry, label: event.target.value } : entry,
                  ),
                })
              }
            />
            <span>
              <BusinessNumberInput
                optional
                money
                min={0}
                max={1000000}
                label={t("Preis in Euro")}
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
            </span>
            <IconButton
              label={t("Preis entfernen")}
              onClick={() => change({ prices: item.prices.filter(entry => entry.id !== price.id) })}
            >
              <X size={18} strokeWidth={1.8} aria-hidden="true" />
            </IconButton>
          </div>
        ))}
        <Button
          variant="quiet"
          disabled={item.prices.length >= LIMIT.prices}
          onClick={() => change({ prices: [...item.prices, { id: newId(), label: "", cents: null }] })}
        >
          <Plus size={17} strokeWidth={1.8} aria-hidden="true" />
          {item.prices.length ? t("Weitere Größe") : t("Preis hinzufügen")}
        </Button>
      </section>
      <section>
        <h3>{t("Kennzeichen")}</h3>
        <div className={styles.signs}>
          {SIGNS.map(entry => {
            const on = hasSign(signs.words, entry);
            const word = t(entry.word);
            return (
              <button
                key={entry.word}
                type="button"
                aria-pressed={on}
                onClick={() => sign({ words: on ? withoutSign(signs.words, entry) : [...signs.words, entry.word] })}
              >
                <entry.icon size={16} strokeWidth={1.8} aria-hidden="true" />
                {word}
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h3>{t("Enthält")}</h3>
        <div className={styles.allergens}>
          {ALLERGENS.map(([letter, name]) => {
            const on = signs.letters.includes(letter);
            return (
              <button
                key={letter}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  sign({
                    letters: on ? signs.letters.filter(entry => entry !== letter) : [...signs.letters, letter].sort(),
                  })
                }
              >
                <b>{letter}</b>
                {t(name)}
              </button>
            );
          })}
        </div>
        <p>{t("Auf der Website stehen die Buchstaben. Erklären Sie sie einmal unter einer Rubrik.")}</p>
      </section>
      <Field label={t("Weiterer Hinweis")}>
        <Input
          value={signs.rest}
          placeholder={t("Herkunft, Jahrgang, nur auf Vorbestellung")}
          maxLength={Math.max(1, 240 - noteLine(signs, "").length - 2)}
          onFocus={() => onNoting(signsOf(item.details))}
          onChange={event => {
            if (!noting) onNoting(signs);
            change({ details: noteLine(signs, event.target.value) });
          }}
          onBlur={() => {
            // Only now a sign that was written out ("vegan") moves to its place.
            if (noting && noting.rest !== signs.rest) change({ details: signText(signsOf(item.details)) });
            onNoting();
          }}
        />
      </Field>
      <section>
        <Toggle
          label={t("Empfehlung")}
          hint={t("Steht in Abschnitten mit einer Auswahl aus der Karte vorn.")}
          checked={item.featured}
          onChange={featured => change({ featured })}
        />
      </section>
      <section className={styles.place}>
        <Field label={t("Steht unter")}>
          <Select
            value={category.id}
            onChange={event => {
              const target = event.target.value;
              write(now =>
                now.map(entry =>
                  entry.id === target
                    ? { ...entry, items: [...entry.items.filter(other => other.id !== item.id), item] }
                    : { ...entry, items: entry.items.filter(other => other.id !== item.id) },
                ),
              );
            }}
          >
            {categories.map(entry => (
              <option
                key={entry.id}
                value={entry.id}
                disabled={entry.id !== category.id && entry.items.length >= LIMIT.items}
              >
                {entry.name || t("Rubrik ohne Namen")}
              </option>
            ))}
          </Select>
        </Field>
        <Button disabled={index <= 0} onClick={() => step(-1)}>
          {t("Nach oben")}
        </Button>
        <Button disabled={index >= category.items.length - 1} onClick={() => step(1)}>
          {t("Nach unten")}
        </Button>
      </section>
      <footer>
        <Button variant="quiet" disabled={full || category.items.length >= LIMIT.items} onClick={onDuplicate}>
          <Copy size={16} strokeWidth={1.8} aria-hidden="true" />
          {t("Duplizieren")}
        </Button>
        <Button variant="danger" onClick={onRemove}>
          <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
          {t("Entfernen")}
        </Button>
      </footer>
    </div>
  );
}
