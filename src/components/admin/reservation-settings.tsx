"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Minus, Plus, X } from "lucide-react";
import {
  reservationClock,
  reservationSettingsProblems,
  type ReservationProblem,
  type ReservationSettings,
} from "@/lib/reservations/model";
import { useAdminLanguage } from "./admin-language";
import { Button, Field, IconButton, Input, Toggle, newId } from "./admin-ui";
import { ServiceHours } from "./day/service-hours";
import { TableGlyph } from "./day/table-glyph";
import styles from "./reservation-settings.module.css";

type Section = ReservationProblem["section"];
export type SettingMarks = (section: Section, id: string | undefined, field: string) => Record<string, unknown>;

/** The room, the hours of the week, the days off and the rules for a request: one after the other, without boxes. */
export function ReservationSettingsForm({
  settings,
  onChange,
  onRemoved,
  help,
}: {
  settings: ReservationSettings;
  onChange: (settings: ReservationSettings) => void;
  /** Says what is gone and offers the way back. */
  onRemoved?: (text: string, undo: () => void) => void;
  help?: string;
}) {
  const { t } = useAdminLanguage();
  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  });
  const update = <K extends keyof ReservationSettings>(key: K, value: ReservationSettings[K]) =>
    onChange({ ...settings, [key]: value });
  /** Takes an entry out; "Rückgängig" puts it back where it was. */
  function remove<K extends "tables" | "windows" | "closures">(key: K, id: string, text: string) {
    const list = settings[key] as { id: string }[];
    const index = list.findIndex(entry => entry.id === id);
    const entry = list[index];
    if (!entry) return;
    onChange({ ...settings, [key]: list.filter(other => other.id !== id) });
    onRemoved?.(text, () => {
      const now = [...(latest.current[key] as { id: string }[])];
      now.splice(Math.min(index, now.length), 0, entry);
      onChange({ ...latest.current, [key]: now });
    });
  }
  // Every problem is named under its own entry and its field is marked, so a draft the server would refuse never has
  // to be explained by a general message.
  const problems = reservationSettingsProblems(settings);
  const problemsOf = (section: Section, id?: string) =>
    problems.filter(problem => problem.section === section && problem.id === id);
  const problemId = (section: string, id = "rules") => `reservation-problem-${section}-${id}`;
  const marks: SettingMarks = (section, id, field) =>
    problemsOf(section, id).some(problem => problem.field === field)
      ? { "aria-invalid": true, "aria-describedby": problemId(section, id) }
      : {};
  const problemText = (section: Section, id?: string) => {
    const found = problemsOf(section, id);
    return found.length ? (
      <p className="cms-hospitality-problem" id={problemId(section, id)}>
        {[...new Set(found.map(problem => t(problem.message, problem.values)))].join(" ")}
      </p>
    ) : null;
  };
  const number = (
    value: number,
    min: number,
    max: number,
    onInput: (value: number) => void,
    mark: Record<string, unknown> = {},
    label?: string,
  ) => (
    <Input
      type="number"
      inputMode="numeric"
      aria-label={label}
      value={Number.isFinite(value) ? value : ""}
      min={min}
      max={max}
      step={1}
      onChange={event => onInput(event.target.valueAsNumber)}
      {...mark}
    />
  );
  /** A number with what it counts behind it. */
  const rule = (
    field: "interval" | "minNotice" | "advanceDays" | "holdHours",
    label: string,
    unit: string,
    min: number,
    max: number,
  ) => (
    <Field label={label}>
      <span className={styles.unit}>
        {number(settings[field], min, max, value => update(field, value), marks("rules", undefined, field))}
        <em>{unit}</em>
      </span>
    </Field>
  );
  const section = (title: string, hint: string, children: ReactNode, action?: ReactNode) => (
    <section className={styles.section}>
      <header>
        <h2>{title}</h2>
        <p>{hint}</p>
      </header>
      {children}
      {action}
    </section>
  );
  function addClosure() {
    let today: string;
    try {
      today = reservationClock(new Date(), settings.timeZone).date;
    } catch {
      today = new Date().toISOString().slice(0, 10);
    }
    update("closures", [...settings.closures, { id: newId(), name: "", from: today, to: today }]);
  }
  const patch = <K extends "tables" | "closures">(
    key: K,
    id: string,
    values: Partial<ReservationSettings[K][number]>,
  ) =>
    onChange({
      ...settings,
      [key]: (settings[key] as { id: string }[]).map(entry => (entry.id === id ? { ...entry, ...values } : entry)),
    });

  return (
    <div className={`cms-hospitality-settings ${styles.settings}`} data-help={help}>
      {section(
        t("Tische"),
        t("Gäste bekommen den kleinsten freien Tisch, an den alle passen."),
        <ul className={styles.tables}>
          {settings.tables.map(table => (
            <li key={table.id} data-off={!table.active || undefined}>
              <span className={styles.glyph}>
                <TableGlyph seats={table.capacity} waiting={!table.active} />
              </span>
              <Input
                aria-label={t("Tischname")}
                value={table.name}
                maxLength={100}
                {...marks("tables", table.id, "name")}
                onChange={event => patch("tables", table.id, { name: event.target.value })}
              />
              <span className={styles.seats} role="group" aria-label={t("Plätze an {p1}", { p1: table.name })}>
                <button
                  type="button"
                  aria-label={t("Ein Platz weniger")}
                  disabled={!(table.capacity > 1)}
                  onClick={() => patch("tables", table.id, { capacity: Math.max(1, table.capacity - 1) })}
                >
                  <Minus size={16} strokeWidth={1.9} aria-hidden="true" />
                </button>
                {number(
                  table.capacity,
                  1,
                  24,
                  capacity => patch("tables", table.id, { capacity }),
                  marks("tables", table.id, "capacity"),
                  t("Plätze"),
                )}
                <button
                  type="button"
                  aria-label={t("Ein Platz mehr")}
                  disabled={table.capacity >= 24}
                  onClick={() =>
                    patch("tables", table.id, {
                      capacity: Math.min(24, (Number.isFinite(table.capacity) ? table.capacity : 0) + 1),
                    })
                  }
                >
                  <Plus size={16} strokeWidth={1.9} aria-hidden="true" />
                </button>
              </span>
              <span className={styles.use}>
                <Toggle
                  label={t("Buchbar")}
                  checked={table.active}
                  onChange={active => patch("tables", table.id, { active })}
                />
              </span>
              <IconButton
                label={t("{p1} entfernen", { p1: table.name || t("Tisch") })}
                onClick={() =>
                  remove("tables", table.id, t("{p1} ist entfernt.", { p1: table.name || t("Der Tisch") }))
                }
              >
                <X size={18} strokeWidth={1.8} aria-hidden="true" />
              </IconButton>
              {problemText("tables", table.id)}
            </li>
          ))}
        </ul>,
        <Button
          disabled={settings.tables.length >= 80}
          onClick={() =>
            update("tables", [
              ...settings.tables,
              { id: newId(), name: t("Tisch {p1}", { p1: settings.tables.length + 1 }), capacity: 2, active: true },
            ])
          }
        >
          <Plus size={17} strokeWidth={1.8} aria-hidden="true" />
          {t("Tisch hinzufügen")}
        </Button>,
      )}
      {section(
        t("Wann Gäste kommen können"),
        t("Der letzte Besuch endet zu der Zeit, die hinten steht."),
        <ServiceHours
          windows={settings.windows}
          marks={(id, field) => marks("windows", id, field)}
          problem={id => problemText("windows", id)}
          onChange={windows => update("windows", windows)}
          onRemove={(id, text) => remove("windows", id, text)}
        />,
      )}
      {section(
        t("Geschlossen"),
        t("Urlaub, Feiertage, geschlossene Gesellschaft: An diesen Tagen ist online kein Tisch zu haben."),
        settings.closures.length > 0 && (
          <ul className={styles.closures}>
            {settings.closures.map(closure => (
              <li key={closure.id}>
                <Input
                  type="date"
                  aria-label={t("Erster Tag")}
                  value={closure.from}
                  {...marks("closures", closure.id, "from")}
                  onChange={event => patch("closures", closure.id, { from: event.target.value })}
                />
                <span aria-hidden="true">{t("bis")}</span>
                <Input
                  type="date"
                  aria-label={t("Letzter Tag")}
                  min={closure.from}
                  value={closure.to}
                  {...marks("closures", closure.id, "to")}
                  onChange={event => patch("closures", closure.id, { to: event.target.value })}
                />
                <Input
                  aria-label={t("Anlass")}
                  placeholder={t("Anlass, zum Beispiel Betriebsurlaub")}
                  value={closure.name}
                  maxLength={100}
                  onChange={event => patch("closures", closure.id, { name: event.target.value })}
                />
                <IconButton
                  label={t("Schließzeit entfernen")}
                  onClick={() => remove("closures", closure.id, t("Die Schließzeit ist entfernt."))}
                >
                  <X size={18} strokeWidth={1.8} aria-hidden="true" />
                </IconButton>
                {problemText("closures", closure.id)}
              </li>
            ))}
          </ul>
        ),
        <Button disabled={settings.closures.length >= 100} onClick={addClosure}>
          <Plus size={17} strokeWidth={1.8} aria-hidden="true" />
          {t("Schließzeit eintragen")}
        </Button>,
      )}
      {section(
        t("Regeln für Anfragen"),
        t("Mit diesen Zahlen rechnet die Website, welche Zeiten sie anbietet."),
        <div className={styles.rules}>
          {rule("interval", t("Abstand zwischen zwei Uhrzeiten"), t("Minuten"), 5, 120)}
          {rule("minNotice", t("So kurz vorher geht es noch"), t("Minuten"), 0, 1440)}
          {rule("advanceDays", t("So weit im Voraus"), t("Tage"), 1, 120)}
          {rule("holdHours", t("So lange hält eine Anfrage den Tisch frei"), t("Stunden"), 1, 48)}
          <Field label={t("Zeitzone")}>
            <Input
              value={settings.timeZone}
              maxLength={80}
              autoCapitalize="none"
              spellCheck={false}
              {...marks("rules", undefined, "timeZone")}
              onChange={event => update("timeZone", event.target.value)}
            />
          </Field>
          {problemText("rules")}
        </div>,
      )}
    </div>
  );
}
