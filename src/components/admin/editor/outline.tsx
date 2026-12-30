"use client";

import { useMemo, useRef, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  MoveVertical,
  PanelLeftClose,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { sectionLabel } from "@/lib/content-changes";
import { sectionShortName } from "@/lib/section-kinds";
import { languageForSlug } from "@/lib/site-languages";
import type { PageContent, Section, WebsiteContent } from "@/lib/types";
import { Menu, MenuItem, MenuLine } from "../admin-kit";
import { Button, Modal, SearchField } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import { useCloseRequest } from "../sheet-gesture";
import { SiteMiniature } from "../site-miniature";
import { useSortable } from "../sortable";
import type { EditorCommands } from "./context-bar";
import styles from "./outline.module.css";

/**
 * The order of the page: every section as a small picture of itself. Pull it to another place, or use the keys. On a
 * phone it is a view of its own with larger pictures.
 */
const SEARCH_FROM = 13;
const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase();

/** One section as a page of its own: its picture is drawn again only when this section changes. */
const alone = new WeakMap<Section, { of: PageContent; page: PageContent }>();
function pageWith(section: Section, page: PageContent): PageContent {
  const known = alone.get(section);
  if (known && known.of.id === page.id) return known.page;
  const single = {
    id: page.id + "--" + section.id,
    title: section.name,
    slug: page.slug,
    seo: { title: "", description: "" },
    sections: [section.visible ? section : { ...section, visible: true }],
  } as PageContent;
  alone.set(section, { of: page, page: single });
  return single;
}

export function SectionPicture({
  section,
  page,
  content,
  aspect = "16 / 10",
}: {
  section: Section | undefined;
  page: PageContent;
  content: WebsiteContent;
  aspect?: string;
}) {
  return section ? (
    <SiteMiniature
      content={content}
      page={pageWith(section, page)}
      sections={[section.id]}
      device="tablet"
      aspect={aspect}
    />
  ) : (
    <Layers size={16} strokeWidth={1.6} aria-hidden="true" />
  );
}

export type OutlineProps = {
  page: PageContent;
  content: WebsiteContent;
  /** The section as the website shows it (examples in the layout of a template), for its picture. */
  pictureOf: (section: Section) => Section | undefined;
  /** Why the website leaves a section out although it is switched on. */
  hiddenReason: (section: Section) => string | undefined;
  locked: (id: string) => boolean;
  selected?: string;
  commands: EditorCommands;
  onSelect: (id: string, keyboard: boolean) => void;
  onClose: () => void;
  phone: boolean;
  /** The section somebody looks at in the library, at the place where it would stand. */
  trial?: { section?: Section; index: number };
};

const withTrial = (list: Section[], trial: OutlineProps["trial"]) =>
  trial?.section ? [...list.slice(0, trial.index), trial.section, ...list.slice(trial.index)] : list;

export function EditorOutline({
  page,
  content,
  pictureOf,
  hiddenReason,
  locked,
  selected,
  commands,
  onSelect,
  onClose,
  phone,
  trial,
}: OutlineProps) {
  const { t } = useAdminLanguage();
  const language = languageForSlug(page.slug);
  const list = useRef<HTMLOListElement>(null);
  const [query, setQuery] = useState("");
  const { sections } = page;
  const terms = plain(query).trim().split(/\s+/u).filter(Boolean);
  const shown = useMemo(
    () =>
      sections.filter(section => {
        const text = plain([section.name, section.content.heading].join(" "));
        return terms.every(term => text.includes(term));
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the terms follow from the query
    [sections, query],
  );
  useSortable(list, {
    ids: sections.map(section => section.id),
    name: id => {
      const section = sections.find(entry => entry.id === id);
      return section ? sectionLabel(section) : "";
    },
    onMove: commands.moveSection,
    disabled: terms.length > 0 || Boolean(trial),
    dark: !phone,
    t,
  });
  useCloseRequest(phone, onClose);
  return (
    <nav
      className={styles.outline}
      data-phone={phone || undefined}
      data-canvas-tools=""
      aria-label={t("Aufbau der Seite")}
      data-help="editor-outline"
    >
      <header className={styles.head}>
        <h2>{phone ? t("Aufbau: {p1}", { p1: page.title }) : t("Aufbau")}</h2>
        {phone ? (
          <button type="button" className={styles.done} data-outline-done="" onClick={onClose}>
            {t("Fertig")}
          </button>
        ) : (
          <button
            type="button"
            className={styles.icon}
            aria-label={t("Aufbau ausblenden")}
            title={t("Aufbau ausblenden")}
            data-help="editor-outline-toggle"
            onClick={onClose}
          >
            <PanelLeftClose size={17} strokeWidth={1.7} aria-hidden="true" />
          </button>
        )}
      </header>
      <div className={styles.scroll}>
        {sections.length >= SEARCH_FROM && (
          <SearchField value={query} onChange={setQuery} label={t("Abschnitt finden")} />
        )}
        <ol ref={list} className={styles.list}>
          {withTrial(shown, trial).map(section => {
            const name = sectionLabel(section);
            const short = sectionShortName(section);
            if (section === trial?.section)
              return (
                <li key="trial" className={styles.trial} data-trial="">
                  <span className={styles.select}>
                    <span className={styles.picture}>
                      <SectionPicture section={section} page={page} content={content} aspect="16 / 11" />
                    </span>
                    <span className={styles.name}>
                      <span lang={short.own ? language : undefined}>{short.own ? short.text : t(short.text)}</span>
                    </span>
                  </span>
                </li>
              );
            const reason = section.visible ? hiddenReason(section) : t("Ausgeblendet");
            const fixed = locked(section.id);
            return (
              <li
                key={section.id}
                data-section-row={section.id}
                data-sort-id={section.id}
                data-current={section.id === selected || undefined}
                data-off={reason ? "" : undefined}
              >
                <button
                  type="button"
                  className={`${styles.select} cms-section-select`}
                  aria-current={section.id === selected ? "true" : undefined}
                  title={short.own && short.text.startsWith(name.slice(0, 40)) ? undefined : name}
                  data-sort-body=""
                  // Enter leads to the section itself, a click stays in the list.
                  onClick={event => onSelect(section.id, event.detail === 0)}
                >
                  <span className={styles.picture}>
                    <SectionPicture
                      section={pictureOf(section)}
                      page={page}
                      content={content}
                      aspect={phone ? "3 / 2" : "16 / 11"}
                    />
                  </span>
                  <span className={styles.name}>
                    <span lang={short.own ? language : undefined}>{short.own ? short.text : t(short.text)}</span>
                    {reason && <small>{section.visible ? t(reason) : reason}</small>}
                  </span>
                </button>
                <span className={styles.actions} data-help="section-row-actions">
                  <Menu label={t("Aktionen für „{p1}“", { p1: name })} className={styles.icon} align="end">
                    {!fixed && (
                      <MenuItem
                        icon={section.visible ? EyeOff : Eye}
                        onSelect={() => commands.changeSection({ ...section, visible: !section.visible })}
                      >
                        {section.visible ? t("Ausblenden") : t("Einblenden")}
                      </MenuItem>
                    )}
                    {!fixed && (
                      <MenuItem icon={Copy} onSelect={() => commands.duplicateSection(section.id)}>
                        {t("Verdoppeln")}
                      </MenuItem>
                    )}
                    <MenuItem
                      icon={MoveVertical}
                      disabled={sections.length < 2}
                      onSelect={() => commands.chooseSectionPlace(section.id)}
                    >
                      {t("Verschieben nach …")}
                    </MenuItem>
                    <MenuItem
                      icon={SlidersHorizontal}
                      onSelect={() => {
                        commands.select({ kind: "section", sectionId: section.id });
                        commands.openSettings();
                      }}
                    >
                      {t("Alle Einstellungen")}
                    </MenuItem>
                    {!fixed && (
                      <>
                        <MenuLine />
                        <MenuItem icon={Trash2} tone="danger" onSelect={() => commands.removeSection(section.id)}>
                          {t("Löschen")}
                        </MenuItem>
                      </>
                    )}
                  </Menu>
                  <button
                    type="button"
                    className={`${styles.icon} ${styles.grip}`}
                    data-sort-grip=""
                    aria-label={t("„{p1}“ verschieben. Leertaste nimmt auf, Pfeiltasten bewegen, Leertaste legt ab.", {
                      p1: name,
                    })}
                    title={t("Ziehen zum Verschieben")}
                  >
                    <GripVertical size={16} aria-hidden="true" />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
        {terms.length > 0 && !shown.length && <p className={styles.none}>{t("Kein passender Abschnitt.")}</p>}
      </div>
      <div className={styles.foot} hidden={Boolean(trial)}>
        <button
          type="button"
          className={styles.add}
          data-help="add-section"
          onClick={() => {
            const at = sections.findIndex(section => section.id === selected);
            commands.insertSection(at < 0 ? sections.length : at + 1);
          }}
        >
          <Plus size={17} strokeWidth={2} aria-hidden="true" />
          <span>{t("Abschnitt einfügen")}</span>
        </button>
      </div>
    </nav>
  );
}

/** Moving without pulling: every place of the page as a line to press. */
export function PlaceDialog({
  section,
  page,
  content,
  pictureOf,
  onMove,
  onClose,
}: {
  section: Section;
  page: PageContent;
  content: WebsiteContent;
  pictureOf: (section: Section) => Section | undefined;
  onMove: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useAdminLanguage();
  const from = page.sections.findIndex(entry => entry.id === section.id);
  const others = page.sections.filter(entry => entry.id !== section.id);
  const place = (index: number) => (
    <li key={"place-" + index} className={styles.place}>
      {index !== from && (
        <button type="button" onClick={() => onMove(index)}>
          <span>{index === 0 ? t("An den Anfang") : index === others.length ? t("Ans Ende") : t("Hierher")}</span>
        </button>
      )}
    </li>
  );
  return (
    <Modal
      title={t("„{p1}“ verschieben", { p1: sectionLabel(section) })}
      onClose={onClose}
      footer={<Button onClick={onClose}>{t("Abbrechen")}</Button>}
    >
      <ol className={styles.places}>
        {place(0)}
        {others.map((entry, index) => [
          <li key={entry.id} className={styles.neighbour}>
            <span className={styles.picture}>
              <SectionPicture section={pictureOf(entry)} page={page} content={content} aspect="16 / 11" />
            </span>
            <span>{sectionLabel(entry)}</span>
          </li>,
          place(index + 1),
        ])}
      </ol>
    </Modal>
  );
}
