"use client";

// The pages of a design: as a strip below the work (wide screens and tablets) and as a grid in a sheet (phones).
// Folded formats show their two real sheets with the folds, so "Außenseite" and "Innenseite" explain themselves.

import { ArrowLeft, ArrowRight, CopyPlus, Plus, Trash2 } from "lucide-react";
import { MAX_PAGES, formatInfo, hasFreePages, sheetsFor, type PanelSpec } from "@/lib/flyers/formats";
import type { FlyerDocument } from "@/lib/flyers/schema";
import { Menu, MenuItem, MenuLine } from "../admin-kit";
import { stripMenuClass, type StripGroup } from "../studio/page-strip";
import { PanelView } from "./element-view";
import { useFlyerText, type FlyerText } from "./i18n";
import styles from "./flyers.module.css";

/** Pages grouped by the sheet of paper they lie on; free pages are one group. */
export function pageGroups(doc: FlyerDocument, specs: PanelSpec[], t: FlyerText): StripGroup[] {
  const page = (id: string) => {
    const at = specs.findIndex(entry => entry.id === id);
    const spec = specs[at];
    return { id, label: t(spec.label), hint: t(spec.hint), ratio: spec.width / spec.height, number: at + 1 };
  };
  if (hasFreePages(doc.type))
    return [{ id: "pages", pages: specs.map(spec => ({ ...page(spec.id), hint: undefined })) }];
  const info = formatInfo[doc.type];
  return sheetsFor(doc.type, {
    orientation: doc.orientation,
    ids: doc.panels.map(entry => entry.id),
    size: doc.size,
  }).map(sheet => ({
    id: sheet.id,
    label: info.folded ? t(sheet.label) : undefined,
    joined: info.folded,
    pages: sheet.placements.map(placement => page(placement.panel)),
  }));
}

export interface PageActions {
  count: number;
  /** Position of the open page. */
  at: number;
  add: (duplicate: boolean) => void;
  move: (delta: number) => void;
  remove: () => void;
}

/** What can be done with the open page. `scene`: the pages of a video are called scenes. */
export function PageMenu({ pages, scene = false }: { pages: PageActions; scene?: boolean }) {
  const { t } = useFlyerText();
  return (
    <Menu
      label={
        scene
          ? t("Szene {number}: Aktionen", { number: pages.at + 1 })
          : t("Seite {number}: Aktionen", { number: pages.at + 1 })
      }
      className={stripMenuClass}
      align="end"
      side="top"
    >
      <MenuItem icon={CopyPlus} disabled={pages.count >= MAX_PAGES} onSelect={() => pages.add(true)}>
        {t("Duplizieren")}
      </MenuItem>
      <MenuItem icon={ArrowLeft} disabled={pages.at === 0} onSelect={() => pages.move(-1)}>
        {t("Nach vorne")}
      </MenuItem>
      <MenuItem icon={ArrowRight} disabled={pages.at === pages.count - 1} onSelect={() => pages.move(1)}>
        {t("Nach hinten")}
      </MenuItem>
      <MenuLine />
      <MenuItem icon={Trash2} tone="danger" disabled={pages.count < 2} onSelect={pages.remove}>
        {t("Löschen")}
      </MenuItem>
    </Menu>
  );
}

/** Phones: the pages as pictures, below them what can be done with the open one. */
export function PageGrid({
  doc,
  specs,
  current,
  onPick,
  pages,
}: {
  doc: FlyerDocument;
  specs: PanelSpec[];
  current: string;
  onPick: (id: string) => void;
  pages: PageActions | null;
}) {
  const { t } = useFlyerText();
  return (
    <>
      {pageGroups(doc, specs, t).map(group => (
        <section key={group.id} className={styles.pageGroup} aria-label={group.label ?? t("Seiten des Designs")}>
          {group.label && <h3>{group.label}</h3>}
          <ol className={styles.pageGrid} data-joined={group.joined || undefined}>
            {group.pages.map(entry => {
              const page = doc.panels.find(item => item.id === entry.id)!;
              const spec = specs.find(item => item.id === entry.id)!;
              // Three pages of a folded sheet share the width; other pages keep a comfortable size.
              const height = group.joined ? 132 : 116;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={styles.pageTile}
                    aria-current={entry.id === current}
                    onClick={() => onPick(entry.id)}
                  >
                    <span style={{ height, width: Math.round(height * entry.ratio) }}>
                      <PanelView
                        panel={page}
                        width={spec.width}
                        height={spec.height}
                        scale={height / (spec.height * 8)}
                      />
                    </span>
                    <strong>{entry.label}</strong>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {pages && (
        <div className={styles.pageActions} role="group" aria-label={t("Seiten verwalten")}>
          <button
            type="button"
            className={styles.small}
            data-page-action="add"
            disabled={pages.count >= MAX_PAGES}
            onClick={() => pages.add(false)}
          >
            <Plus size={17} aria-hidden="true" /> {t("Neue Seite")}
          </button>
          <button
            type="button"
            className={styles.small}
            data-page-action="duplicate"
            disabled={pages.count >= MAX_PAGES}
            onClick={() => pages.add(true)}
          >
            <CopyPlus size={17} aria-hidden="true" /> {t("Duplizieren")}
          </button>
          <button
            type="button"
            className={`${styles.small} ${styles.iconOnly}`}
            aria-label={t("Seite nach vorne")}
            title={t("Seite nach vorne")}
            disabled={pages.at === 0}
            onClick={() => pages.move(-1)}
          >
            <ArrowLeft size={17} />
          </button>
          <button
            type="button"
            className={`${styles.small} ${styles.iconOnly}`}
            aria-label={t("Seite nach hinten")}
            title={t("Seite nach hinten")}
            disabled={pages.at === pages.count - 1}
            onClick={() => pages.move(1)}
          >
            <ArrowRight size={17} />
          </button>
          <button
            type="button"
            className={`${styles.small} ${styles.iconOnly}`}
            aria-label={t("Seite löschen")}
            title={t("Seite löschen")}
            data-danger=""
            disabled={pages.count < 2}
            onClick={pages.remove}
          >
            <Trash2 size={17} />
          </button>
        </div>
      )}
    </>
  );
}
