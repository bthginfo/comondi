"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";
import {
  Archive,
  Bot,
  ChevronRight,
  Clock3,
  Cookie,
  Globe,
  KeyRound,
  Palette,
  PanelTop,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  ToggleRight,
  UserRoundCog,
  X,
  type LucideIcon,
} from "lucide-react";
import { findSettingAreas, findSettingFields } from "@/lib/admin-settings-search";
import { useAdminLanguage } from "../admin-language";
import { settingGroups, settingTabs, type SettingTab } from "../setting-tabs";
import styles from "./setting-list.module.css";

const icons: Record<SettingTab, LucideIcon> = {
  general: Globe,
  contact: Clock3,
  navigation: PanelTop,
  design: Palette,
  modules: ToggleRight,
  privacy: Cookie,
  email: Send,
  app: Smartphone,
  data: Archive,
  security: KeyRound,
};
/** Areas of their own that people look for in the settings of a phone. */
export interface SettingLink {
  id: "team" | "agents" | "security";
  title: string;
  href: string;
  value?: string;
}
const linkIcons: Record<SettingLink["id"], LucideIcon> = {
  team: UserRoundCog,
  agents: Bot,
  security: ShieldCheck,
};

/** Opens an area by its address as a step of the history, the way the back button does; a new tab stays a new tab. */
function openInPlace(event: MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.pushState(null, "", event.currentTarget.href);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/**
 * Every area with what is set in it. Beside its subject the list names the value below the area, on its own (phone) at
 * the end of the row, the way the settings of a phone do. The search finds single fields too.
 */
export function SettingList({
  tabs,
  current,
  values,
  swatches,
  changed,
  links = [],
  single,
  onSelect,
}: {
  tabs: readonly SettingTab[];
  current: SettingTab | null;
  values: Partial<Record<SettingTab, string>>;
  /** The colours of the website, for the row about its design. */
  swatches: readonly string[];
  changed: readonly SettingTab[];
  links?: readonly SettingLink[];
  /** The list fills the screen; a subject opens in its place. */
  single: boolean;
  onSelect: (tab: SettingTab, field?: string) => void;
}) {
  const { t } = useAdminLanguage();
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLElement>(null);
  const titles = useMemo(
    () => Object.fromEntries(settingTabs.map(tab => [tab.id, t(tab.title)])) as Record<SettingTab, string>,
    [t],
  );
  const searching = query.trim().length > 0;
  const fields = searching ? findSettingFields(query, tabs, t) : [];
  const areas = searching
    ? findSettingAreas(
        tabs.map(id => ({ id, title: titles[id] })),
        query,
      )
    : [];
  // An area is a result of its own only where no field of it is: „SMTP“ leads to the fields, „Dark Mode“ to the switch.
  const alone = areas.filter(area => !fields.some(entry => entry.tab === area.id));
  function select(tab: SettingTab, at?: string) {
    setQuery("");
    onSelect(tab, at);
  }
  function step(from: HTMLElement, by: 1 | -1) {
    const rows = [...(root.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
    const index = rows.indexOf(from);
    if (index < 0) rows[0]?.focus();
    else if (index + by < 0) field.current?.focus();
    else rows[index + by]?.focus();
  }
  return (
    <nav
      ref={root}
      className={styles.list}
      data-single={single || undefined}
      aria-label={t("Einstellungsbereiche")}
      onKeyDown={event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        if (!(event.target instanceof HTMLElement)) return;
        if (event.target === field.current && event.key === "ArrowUp") return;
        event.preventDefault();
        step(event.target, event.key === "ArrowDown" ? 1 : -1);
      }}
    >
      <label className={`cms-search ${styles.search}`}>
        <Search size={17} strokeWidth={1.8} aria-hidden="true" />
        <input
          ref={field}
          type="search"
          enterKeyHint="search"
          aria-label={t("Einstellungen suchen")}
          placeholder={t("Einstellungen suchen")}
          value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              event.stopPropagation();
              setQuery("");
            }
            if (event.key === "Enter" && searching) {
              event.preventDefault();
              if (fields[0]) select(fields[0].tab as SettingTab, fields[0].id);
              else if (alone[0]) select(alone[0].id);
            }
          }}
        />
        {query && (
          <button
            type="button"
            aria-label={t("Suche leeren")}
            onClick={() => {
              setQuery("");
              field.current?.focus();
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </label>
      {searching ? (
        fields.length + alone.length ? (
          <ul className={styles.group} data-results="">
            {fields.map(entry => (
              <li key={`${entry.tab}/${entry.id}`}>
                <button
                  type="button"
                  className={styles.row}
                  data-row=""
                  data-result=""
                  onClick={() => select(entry.tab as SettingTab, entry.id)}
                >
                  <span className={styles.text}>
                    <strong>{entry.title}</strong>
                    <span className={styles.value}>
                      <span>{titles[entry.tab as SettingTab]}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {alone.map(area => (
              <li key={area.id}>
                <button type="button" className={styles.row} data-row="" data-result="" onClick={() => select(area.id)}>
                  <span className={styles.text}>
                    <strong>{area.title}</strong>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.none} role="status">
            {t("Dazu gibt es hier keine Einstellung.")}
          </p>
        )
      ) : (
        settingGroups.map((group, index) => {
          const rows = group.filter(id => tabs.includes(id));
          const last = index === settingGroups.length - 1;
          if (!rows.length && !(last && links.length)) return null;
          return (
            <ul className={styles.group} key={group[0]}>
              {rows.map(id => {
                const Icon = icons[id];
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className={styles.row}
                      data-row=""
                      data-area={id}
                      aria-current={current === id ? "page" : undefined}
                      onClick={() => select(id)}
                    >
                      {!single && <Icon size={19} strokeWidth={1.6} aria-hidden="true" />}
                      <span className={styles.text}>
                        <strong>
                          {titles[id]}
                          {changed.includes(id) && (
                            <i className={styles.changed} role="img" aria-label={t("noch nicht gesichert")} />
                          )}
                        </strong>
                        <span className={styles.value}>
                          {id === "design" && (
                            <span className={styles.swatches} aria-hidden="true">
                              {swatches.map((color, place) => (
                                <i key={place} style={{ background: color }} />
                              ))}
                            </span>
                          )}
                          <span>{values[id]}</span>
                        </span>
                      </span>
                      {single && <ChevronRight className={styles.go} size={17} strokeWidth={1.8} aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
              {last &&
                links.map(link => {
                  const Icon = linkIcons[link.id];
                  return (
                    <li key={link.id}>
                      <a className={styles.row} data-row="" href={link.href} onClick={openInPlace}>
                        {!single && <Icon size={19} strokeWidth={1.6} aria-hidden="true" />}
                        <span className={styles.text}>
                          <strong>{link.title}</strong>
                          {link.value && (
                            <span className={styles.value}>
                              <span>{link.value}</span>
                            </span>
                          )}
                        </span>
                        <ChevronRight className={styles.go} size={17} strokeWidth={1.8} aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
            </ul>
          );
        })
      )}
    </nav>
  );
}
