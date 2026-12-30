"use client";

import { CornerDownLeft } from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { equal } from "@/lib/publication-changes";
import type { CmsState, SiteConfig, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import type { DetailPicture } from "./command-preview";
import type { CommandField, WorkspaceCommand } from "./commands";
import { placesOf, placesText, type Places } from "./where";
import styles from "./command.module.css";

/** The address the server accepts (z.email in src/lib/validation.ts). */
const EMAIL = /^[\w'+.-]+@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;
/** Long values get smaller letters, so an address is not cut off (command.module.css). */
const lettersOf = (value: string) => ({ "--letters": Math.max(12, value.length) }) as CSSProperties;

/** Where the detail stands for visitors right now; looked up when somebody stays with it. */
function usePlaces(field: CommandField, { published, publishedAt }: Pick<CmsState, "published" | "publishedAt">) {
  const [places, setPlaces] = useState<Places>();
  const value =
    "inputs" in field
      ? field.inputs.map(input => published.config[input.key]).find(Boolean)
      : published.config.openingHours.map(row => row.hours).find(Boolean);
  useEffect(() => {
    if (!value || !publishedAt) return;
    let gone = false;
    const timer = window.setTimeout(() => {
      void placesOf(value, published, publishedAt).then(found => {
        if (!gone) setPlaces(found);
      });
    }, 250);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [value, published, publishedAt]);
  return places;
}

/** The website with what is typed right now, for the picture below the field. */
function useLive(content: WebsiteContent, typed: Partial<SiteConfig>) {
  const text = useDeferredValue(JSON.stringify(typed));
  return useMemo(
    () => ({ ...content, config: { ...content.config, ...(JSON.parse(text) as Partial<SiteConfig>) } }),
    [content, text],
  );
}

/**
 * A detail of the website, large and changed on the spot: Enter in the list puts the cursor in, Enter here takes the
 * new value into the draft. Shown beside the list, on a phone in its place.
 */
export function CommandFieldForm({
  command,
  content,
  state,
  Picture,
  active,
  onEnter,
  onDone,
}: {
  command: WorkspaceCommand;
  content: WebsiteContent;
  /** With room for it, the place on the website where the detail stands. */
  Picture?: typeof DetailPicture;
  /** What is online, to say where the detail stands. */
  state: Pick<CmsState, "published" | "publishedAt">;
  /** The cursor belongs in here now. */
  active: boolean;
  onEnter: () => void;
  onDone: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const id = useId();
  const field = command.field!;
  const places = usePlaces(field, state);
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(() => ("inputs" in field ? field.inputs.map(input => input.value) : []));
  const [rows, setRows] = useState(() =>
    "hours" in field ? (field.hours.length ? field.hours : [{ day: "", hours: "" }]) : [],
  );
  const [problem, setProblem] = useState<{ index: number; text: string }>();

  useLayoutEffect(() => {
    if (!active || form.current?.contains(document.activeElement)) return;
    const first = form.current?.querySelector<HTMLInputElement>("[data-start]");
    first?.focus({ preventScroll: true });
    first?.select();
  }, [active]);

  function take(event: FormEvent) {
    event.preventDefault();
    if (!active) return onEnter();
    if ("hours" in field) {
      const kept = rows
        .map(row => ({ day: row.day.trim(), hours: row.hours.trim() }))
        .filter(row => row.day || row.hours);
      if (!equal(kept, field.hours)) field.save({ openingHours: kept });
      return onDone();
    }
    const next: Partial<SiteConfig> = {};
    for (const [index, input] of field.inputs.entries()) {
      const value = values[index].trim();
      const text =
        input.required && !value
          ? t("Dieses Feld darf nicht leer sein.")
          : input.type === "email" && value && !EMAIL.test(value)
            ? t("Das ist noch keine vollständige E-Mail-Adresse.")
            : "";
      if (text) {
        setProblem({ index, text });
        form.current?.querySelectorAll("input")[index]?.focus();
        return;
      }
      if (value !== input.value) next[input.key] = value;
    }
    if (Object.keys(next).length) field.save(next);
    onDone();
  }
  const typed: Partial<SiteConfig> =
    "hours" in field
      ? { openingHours: rows }
      : Object.fromEntries(field.inputs.map((input, index) => [input.key, values[index]]));
  const live = useLive(content, typed);
  const home = content.pages.find(page => page.slug === "");
  const spot = places?.foot
    ? home && { pageId: home.id, sectionId: "footer" }
    : (places?.sections[0] ?? (places?.head && home && { pageId: home.id, sectionId: "header" }));
  const shown =
    "inputs" in field
      ? field.inputs.map(input => String(live.config[input.key] ?? "")).find(Boolean)
      : live.config.openingHours.map(row => row.hours).find(Boolean);
  const change = (index: number, part: "day" | "hours", value: string) =>
    setRows(rows.map((row, at) => (at === index ? { ...row, [part]: value } : row)));

  return (
    <form
      ref={form}
      className={styles.edit}
      noValidate
      aria-label={command.label}
      onSubmit={take}
      onFocus={event => {
        if (event.target instanceof HTMLInputElement) onEnter();
      }}
    >
      <p className={styles.name}>{command.label}</p>
      <div className={styles.entries}>
        {"inputs" in field
          ? field.inputs.map((input, index) => (
              <label key={input.key} className={styles.entry} style={lettersOf(input.value)}>
                {input.label && <span>{t(input.label)}</span>}
                <input
                  type={input.type ?? "text"}
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={500}
                  data-start={index === 0 || undefined}
                  aria-label={input.label ? undefined : command.label}
                  aria-invalid={problem?.index === index || undefined}
                  aria-describedby={problem?.index === index ? id : undefined}
                  value={values[index]}
                  onChange={event => {
                    setProblem(undefined);
                    setValues(values.map((value, at) => (at === index ? event.target.value : value)));
                  }}
                />
              </label>
            ))
          : rows.map((row, index) => (
              <div key={index} role="group" className={styles.hours} aria-label={row.day || t("Neue Zeile")}>
                <input
                  type="text"
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={500}
                  aria-label={t("Tag oder Zeitraum")}
                  placeholder={t("Tag oder Zeitraum")}
                  value={row.day}
                  onChange={event => change(index, "day", event.target.value)}
                />
                <input
                  type="text"
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={500}
                  data-start={index === 0 || undefined}
                  aria-label={command.label}
                  placeholder={t("Uhrzeit oder „geschlossen“")}
                  value={row.hours}
                  onChange={event => change(index, "hours", event.target.value)}
                />
              </div>
            ))}
        {"hours" in field && rows.length < 14 && (
          <button
            type="button"
            className={styles.quiet}
            onClick={() => {
              setRows([...rows, { day: "", hours: "" }]);
              requestAnimationFrame(() => {
                const inputs = form.current?.querySelectorAll("input");
                inputs?.[inputs.length - 2]?.focus();
              });
            }}
          >
            {t("Zeile ergänzen")}
          </button>
        )}
        {problem && (
          <p id={id} role="alert" className={styles.problem}>
            {problem.text}
          </p>
        )}
      </div>
      <button type="submit" className={styles.take}>
        {t(active ? "Übernehmen" : "Ändern")}
        <CornerDownLeft size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      {places && <p className={styles.places}>{placesText(places, language, t)}</p>}
      {Picture && spot && (
        <Picture content={live} pageId={spot.pageId} sectionId={spot.sectionId} value={shown ?? ""} />
      )}
    </form>
  );
}
