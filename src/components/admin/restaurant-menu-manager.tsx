"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GripVertical, Plus } from "lucide-react";
import type { MenuCategory, MenuItem, MenuSelection, RestaurantMenu } from "@/lib/restaurant-menu/model";
import { useAdminLanguage } from "./admin-language";
import { Button, Modal, newId, Notice } from "./admin-ui";
import { Area, AreaEmpty, AreaHead, AreaTools, UndoHint, useUndo } from "./area/area";
import { siteFace } from "./area/post-face";
import { SidePanel } from "./area/side-panel";
import { useSiteContent } from "./area/site-context";
import { countWord } from "./area/words";
import { AboveBar } from "./day/draft-bar";
import { MenuItemPanel } from "./day/menu-item-panel";
import { insertedItem, LIMIT } from "./day/menu-order";
import { MenuPaper, type WriteCard } from "./day/menu-paper";
import type { Signs } from "./day/menu-signs";
import { useUnpublished } from "./day/use-unpublished";
import { HospitalityDraftActions, type DraftActions } from "./hospitality-draft-actions";
import { useSortable } from "./sortable";
import styles from "./restaurant-menu-manager.module.css";

export function moveMenuEntry<T>(items: readonly T[], index: number, offset: number) {
  const next = [...items];
  const target = index + offset;
  if (target >= 0 && target < next.length) [next[index], next[target]] = [next[target], next[index]];
  return next;
}

const makeItem = (): MenuItem => ({
  id: newId(),
  name: "",
  description: "",
  details: "",
  visible: true,
  featured: false,
  prices: [{ id: newId(), label: "", cents: null }],
});

/** The headings of the card, to go to them and to put them into another order. */
function Register({
  categories,
  write,
  onGo,
  onAdd,
}: {
  categories: readonly MenuCategory[];
  write: WriteCard;
  onGo: (id: string) => void;
  onAdd: () => void;
}) {
  const { t } = useAdminLanguage();
  const list = useRef<HTMLUListElement>(null);
  const nameOf = (id: string) => categories.find(entry => entry.id === id)?.name.trim() || t("Unbenannte Kategorie");
  useSortable(list, {
    ids: categories.map(category => category.id),
    name: nameOf,
    onMove: (id, index) =>
      write(now => {
        const moved = now.find(entry => entry.id === id);
        if (!moved) return now;
        const next = now.filter(entry => entry.id !== id);
        next.splice(index, 0, moved);
        return next;
      }),
    t,
  });
  return (
    <nav className={styles.register} data-help="menu-categories" aria-label={t("Rubriken")}>
      <h2>{t("Rubriken")}</h2>
      <ul ref={list}>
        {categories.map(entry => (
          <li key={entry.id} data-sort-id={entry.id} data-off={!entry.visible || undefined}>
            <button type="button" data-sort-body="" onClick={() => onGo(entry.id)}>
              <span>{entry.name || t("Unbenannte Kategorie")}</span>
              <small>{entry.items.length}</small>
            </button>
            <span className={styles.grip} data-sort-grip="" aria-hidden="true">
              <GripVertical size={16} strokeWidth={1.8} />
            </span>
          </li>
        ))}
      </ul>
      <Button
        variant="quiet"
        data-help="menu-add-category"
        disabled={categories.length >= LIMIT.categories}
        onClick={onAdd}
      >
        <Plus size={17} strokeWidth={1.8} aria-hidden="true" />
        {t("Neue Rubrik")}
      </Button>
    </nav>
  );
}

/**
 * The card of the house. It is written where it is read: on paper in the faces and colours of the website. In the
 * page editor the same card stands in a dialog, there without a heading and without the bar to save.
 */
export function RestaurantMenuManager({
  menu,
  onChange,
  actions,
  initialSelection,
}: {
  menu: RestaurantMenu;
  onChange: (menu: RestaurantMenu) => void;
  actions?: DraftActions;
  initialSelection?: MenuSelection;
}) {
  const { t, language } = useAdminLanguage();
  const site = useSiteContent();
  const { categories } = menu;
  const [open, setOpen] = useState<string>(),
    [noting, setNoting] = useState<Signs>();
  const [query, setQuery] = useState(""),
    [searching, setSearching] = useState(false);
  const undo = useUndo();
  const place = useRef<HTMLDivElement>(null);
  // Only somebody who may publish is reminded of it.
  const unpublished = useUnpublished("restaurantMenu", menu) && Boolean(actions?.onPublish);
  const look = useMemo(() => (site ? siteFace(site.content.config) : {}), [site]);

  // Several changes can follow each other before the next picture; each builds on the one before.
  const latest = useRef({ menu, onChange });
  useEffect(() => {
    latest.current = { menu, onChange };
  });
  const write: WriteCard = useCallback(change => {
    const { menu, onChange } = latest.current;
    const next = { ...menu, categories: change(menu.categories) };
    latest.current = { menu: next, onChange };
    onChange(next);
  }, []);

  /* ---------- Where the cursor goes ---------- */
  const goal = useRef<string | undefined>(initialSelection?.itemId ?? initialSelection?.categoryId);
  useEffect(() => {
    if (!goal.current) return;
    const id = CSS.escape(goal.current);
    const target = place.current?.querySelector<HTMLElement>(
      `li[data-sort-id="${id}"] textarea, [data-category="${id}"] > header textarea`,
    );
    if (!target) return;
    goal.current = undefined;
    target.closest("li, section")?.scrollIntoView({ block: "center" });
    target.focus({ preventScroll: true });
  });
  const go = (id: string) =>
    place.current
      ?.querySelector(`[data-category="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "start", behavior: "smooth" });

  /* ---------- Changes ---------- */
  const all = categories.flatMap(category => category.items);
  const full = all.length >= LIMIT.total;
  function addCategory(name = "") {
    const next: MenuCategory = { id: newId(), name, description: "", visible: true, items: name ? [makeItem()] : [] };
    goal.current = name ? next.items[0].id : next.id;
    setQuery("");
    write(now => [...now, next]);
  }
  const addItem = useCallback(
    (categoryId: string) => {
      const item = makeItem();
      goal.current = item.id;
      write(now => insertedItem(now, categoryId, Infinity, item));
    },
    [write],
  );
  function removeItem(category: MenuCategory, item: MenuItem) {
    const index = category.items.findIndex(entry => entry.id === item.id);
    setOpen(undefined);
    write(now => now.map(entry => ({ ...entry, items: entry.items.filter(other => other.id !== item.id) })));
    undo.show(t("„{p1}“ ist entfernt.", { p1: item.name.trim() || t("Eintrag ohne Namen") }), () =>
      write(now => insertedItem(now, category.id, index, item)),
    );
  }
  function removeCategory(category: MenuCategory) {
    const index = categories.findIndex(entry => entry.id === category.id);
    setOpen(undefined);
    write(now => now.filter(entry => entry.id !== category.id));
    undo.show(
      category.items.length
        ? t("„{p1}“ ist mit allen Einträgen entfernt.", { p1: category.name.trim() || t("Rubrik ohne Namen") })
        : t("„{p1}“ ist entfernt.", { p1: category.name.trim() || t("Rubrik ohne Namen") }),
      () =>
        write(now => {
          const next = [...now];
          next.splice(Math.min(index, next.length), 0, category);
          return next;
        }),
    );
  }

  /* ---------- What is shown ---------- */
  const words = query.toLocaleLowerCase(language).split(/\s+/).filter(Boolean);
  const shown = words.length
    ? new Set(
        all
          .filter(item =>
            words.every(word =>
              `${item.name} ${item.description} ${item.details}`.toLocaleLowerCase(language).includes(word),
            ),
          )
          .map(item => item.id),
      )
    : undefined;
  const chosenIn = open ? categories.find(category => category.items.some(item => item.id === open)) : undefined;
  const chosen = chosenIn?.items.find(item => item.id === open);
  const closePanel = useCallback(() => setOpen(undefined), []);
  const toggle = useCallback((id: string) => setOpen(now => (now === id ? undefined : id)), []);
  const panel = chosen && chosenIn && (
    <MenuItemPanel
      key={chosen.id}
      item={chosen}
      category={chosenIn}
      categories={categories}
      full={full}
      noting={noting}
      write={write}
      onNoting={setNoting}
      onDuplicate={() => {
        const copy = { ...chosen, id: newId(), prices: chosen.prices.map(price => ({ ...price, id: newId() })) };
        const index = chosenIn.items.indexOf(chosen) + 1;
        goal.current = copy.id;
        setOpen(undefined);
        write(now => insertedItem(now, chosenIn.id, index, copy));
      }}
      onRemove={() => removeItem(chosenIn, chosen)}
    />
  );
  const card = (
    <div
      ref={place}
      className={styles.layout}
      data-beside={actions ? "" : undefined}
      data-panel={panel && actions ? "" : undefined}
    >
      {categories.length > 0 && (
        <Register categories={categories} write={write} onGo={go} onAdd={() => addCategory()} />
      )}
      <div className={styles.paper}>
        {shown && !shown.size && <p className={styles.none}>{t("Dazu steht nichts auf der Karte.")}</p>}
        <MenuPaper
          categories={categories}
          shown={shown}
          look={look}
          open={open}
          noting={noting}
          full={full}
          sorting={!shown}
          write={write}
          onOpen={toggle}
          onAdd={addItem}
          onAddCategory={() => addCategory()}
          onRemoveCategory={removeCategory}
        />
      </div>
    </div>
  );
  if (!actions)
    return (
      <div className={styles.dialog}>
        {card}
        {panel && chosen && (
          <Modal title={chosen.name || t("Neuer Eintrag")} onClose={closePanel} drawer>
            {panel}
          </Modal>
        )}
        <UndoHint entry={undo.entry} onClose={undo.close} />
      </div>
    );

  // The server would refuse a price it cannot read and could only say so in general terms, so saving leads there.
  const wrong = all.some(item => item.prices.some(price => price.cents === -1));
  const guarded: DraftActions = {
    ...actions,
    onSave: async () => {
      if (!wrong) return actions.onSave();
      place.current?.querySelector<HTMLElement>('input[aria-invalid="true"]')?.focus();
    },
  };
  const bar = <HospitalityDraftActions {...guarded} waiting={unpublished} />;
  const hint = (
    <AboveBar lifted={actions.dirty || unpublished}>
      <UndoHint entry={undo.entry} onClose={undo.close} />
    </AboveBar>
  );
  if (!categories.length)
    return (
      <Area>
        <AreaEmpty
          level="h1"
          title={t("Ihre Karte ist noch leer.")}
          action={
            <div className={styles.first} data-help="menu-categories">
              {[t("Speisen"), t("Getränke"), t("Wein")].map(name => (
                <Button key={name} onClick={() => addCategory(name)}>
                  {name}
                </Button>
              ))}
              <Button variant="primary" data-help="menu-add-category" onClick={() => addCategory()}>
                {t("Eigene Rubrik")}
              </Button>
            </div>
          }
        >
          <p>{t("Womit fängt sie an? Danach schreiben Sie Gerichte und Preise direkt auf die Karte.")}</p>
        </AreaEmpty>
        {bar}
        {hint}
      </Area>
    );

  const off = all.filter(item => !item.visible);
  const unpriced = all.filter(item => item.visible && !item.prices.some(price => price.cents !== null)).length;
  const onCard = categories
    .filter(category => category.visible)
    .flatMap(category => category.items.filter(item => item.visible)).length;
  const page = site?.content.pages.find(entry => entry.sections.some(section => section.type === "restaurant-menu"));
  const names = new Intl.ListFormat(language === "en" ? "en-GB" : "de-DE", { type: "conjunction" }).format(
    off.slice(0, 4).map(item => item.name.trim() || t("ein Eintrag ohne Namen")),
  );
  return (
    <Area>
      <AreaHead
        title={
          !onCard
            ? t("Auf der Karte steht gerade nichts.")
            : onCard === 1
              ? t("Ein Eintrag steht auf der Karte.")
              : t("{p1} Einträge stehen auf der Karte.", { p1: countWord(onCard, language, false) })
        }
      >
        {off.length > 0 && (
          <p>
            {off.length > 4
              ? t("Heute aus: {p1} und {p2} weitere.", { p1: names, p2: off.length - 4 })
              : t("Heute aus: {p1}.", { p1: names })}{" "}
            <button
              type="button"
              onClick={() => {
                const ids = new Set(off.map(item => item.id));
                const set = (visible: boolean) =>
                  write(now =>
                    now.map(category => ({
                      ...category,
                      items: category.items.map(item => (ids.has(item.id) ? { ...item, visible } : item)),
                    })),
                  );
                set(true);
                undo.show(t("Alles ist wieder auf der Karte."), () => set(false));
              }}
            >
              {off.length === 1 ? t("Wieder da") : t("Alle wieder da")}
            </button>
          </p>
        )}
        {unpriced > 0 && (
          <p>
            {unpriced === 1
              ? t("Ein Eintrag hat noch keinen Preis.")
              : t("{p1} Einträge haben noch keinen Preis.", { p1: countWord(unpriced, language, false) })}
          </p>
        )}
        {!menu.enabled ? (
          <p>{t("Die Karte ist auf der Website gerade ausgeblendet.")}</p>
        ) : page ? (
          site?.openPage && (
            <p>
              {t("Gäste lesen sie auf der Seite „{p1}“.", { p1: page.title })}{" "}
              <button type="button" onClick={() => site.openPage?.(page.id)}>
                {t("Seite öffnen")}
              </button>
            </p>
          )
        ) : (
          site && (
            <p>{t("Noch zeigt keine Seite die Karte. Fügen Sie einer Seite den Abschnitt „Speisekarte“ hinzu.")}</p>
          )
        )}
      </AreaHead>
      {wrong && (
        <Notice tone="error">{t("Ein Preis lässt sich nicht lesen. Er ist auf der Karte rot umrandet.")}</Notice>
      )}
      {(all.length > 12 || searching) && (
        <AreaTools
          search={{
            value: query,
            onChange: setQuery,
            label: t("Karte durchsuchen"),
            placeholder: t("Name, Beschreibung oder Kennzeichen"),
            open: searching,
            onOpen: setSearching,
          }}
        />
      )}
      {card}
      {panel && chosen && (
        <SidePanel title={chosen.name || t("Neuer Eintrag")} onClose={closePanel}>
          {panel}
        </SidePanel>
      )}
      {bar}
      {hint}
    </Area>
  );
}
