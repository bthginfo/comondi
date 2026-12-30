"use client";

import type { ReactNode } from "react";
import { CopyCheck, Plus, X } from "lucide-react";
import { RESERVATION_DAYS, type ReservationSettings } from "@/lib/reservations/model";
import { useAdminLanguage } from "../admin-language";
import { IconButton, Input, newId } from "../admin-ui";
import { addDays, dayText, minutesOf, clockOf } from "./clock";
import styles from "./service-hours.module.css";

type Window = ReservationSettings["windows"][number];
/** Midnight at the end of a day is 24:00 in the store; the time field of a browser only knows 00:00. */
const shownEnd = (end: string) => (end === "24:00" ? "00:00" : end);
const storedEnd = (end: string) => (end === "00:00" ? "24:00" : end);

/** The week as seven lines. A day without a time is a day off. */
export function ServiceHours({
  windows,
  marks,
  problem,
  onChange,
  onRemove,
}: {
  windows: readonly Window[];
  marks: (id: string, field: string) => Record<string, unknown>;
  problem: (id: string) => ReactNode;
  onChange: (windows: Window[]) => void;
  onRemove: (id: string, text: string) => void;
}) {
  const { language, t } = useAdminLanguage();
  const full = windows.length >= 42;
  const change = (id: string, values: Partial<Window>) =>
    onChange(windows.map(entry => (entry.id === id ? { ...entry, ...values } : entry)));
  /** A new time takes over what the house usually does, the second one of a day begins after the first. */
  function add(day: Window["day"]) {
    const same = windows.filter(entry => entry.day === day);
    const model = windows.at(-1);
    const last = same.at(-1);
    const from = last && last.end ? Math.min(minutesOf(last.end) + 120, 22 * 60) : undefined;
    onChange([
      ...windows,
      {
        id: newId(),
        day,
        start: from !== undefined ? clockOf(from) : (model?.start ?? "17:30"),
        end: from !== undefined ? clockOf(Math.min(from + 180, 24 * 60)) : (model?.end ?? "22:00"),
        duration: model?.duration ?? 90,
      },
    ]);
  }
  /** The times of one day for all others that are open. */
  function copy(day: Window["day"]) {
    const model = windows.filter(entry => entry.day === day);
    const open = RESERVATION_DAYS.filter(entry => windows.some(window => window.day === entry));
    onChange(
      open.flatMap(entry =>
        entry === day ? model : model.map(window => ({ ...window, id: newId(), day: entry as Window["day"] })),
      ),
    );
  }
  const open = new Set(windows.map(entry => entry.day)).size;
  return (
    <ul className={styles.week}>
      {RESERVATION_DAYS.map((day, index) => {
        const list = windows.filter(entry => entry.day === day);
        // 4 January 2027 is a Monday.
        const name = dayText(addDays("2027-01-04", index), language, { weekday: "long" });
        return (
          <li key={day} data-closed={!list.length || undefined}>
            <strong>{name}</strong>
            <div className={styles.times}>
              {!list.length && <span className={styles.closed}>{t("Ruhetag")}</span>}
              {list.map(window => (
                <div key={window.id} className={styles.time} role="group" aria-label={name}>
                  <Input
                    type="time"
                    aria-label={t("Von")}
                    value={window.start}
                    {...marks(window.id, "start")}
                    onChange={event => change(window.id, { start: event.target.value })}
                  />
                  <span aria-hidden="true">{t("bis")}</span>
                  <Input
                    type="time"
                    aria-label={t("Bis")}
                    value={shownEnd(window.end)}
                    {...marks(window.id, "end")}
                    onChange={event => change(window.id, { end: storedEnd(event.target.value) })}
                  />
                  <label className={styles.stay}>
                    <Input
                      type="number"
                      inputMode="numeric"
                      aria-label={t("Dauer eines Besuchs in Minuten")}
                      value={Number.isFinite(window.duration) ? window.duration : ""}
                      min={15}
                      max={360}
                      step={5}
                      {...marks(window.id, "duration")}
                      onChange={event => change(window.id, { duration: event.target.valueAsNumber })}
                    />
                    <em>{t("Min. am Tisch")}</em>
                  </label>
                  <IconButton
                    label={t("{p1}, {p2} bis {p3} entfernen", {
                      p1: name,
                      p2: window.start,
                      p3: shownEnd(window.end),
                    })}
                    onClick={() =>
                      onRemove(
                        window.id,
                        list.length === 1
                          ? t("{p1} ist jetzt Ruhetag.", { p1: name })
                          : t("{p1}: Die Zeit ab {p2} ist entfernt.", { p1: name, p2: window.start }),
                      )
                    }
                  >
                    <X size={18} strokeWidth={1.8} aria-hidden="true" />
                  </IconButton>
                  {problem(window.id)}
                </div>
              ))}
            </div>
            <span className={styles.more}>
              {list.length > 0 && open > 1 && (
                <IconButton label={t("{p1} für alle offenen Tage übernehmen", { p1: name })} onClick={() => copy(day)}>
                  <CopyCheck size={17} strokeWidth={1.8} aria-hidden="true" />
                </IconButton>
              )}
              <IconButton
                label={list.length ? t("Zweite Zeit am {p1}", { p1: name }) : t("{p1} öffnen", { p1: name })}
                disabled={full}
                onClick={() => add(day)}
              >
                <Plus size={18} strokeWidth={1.8} aria-hidden="true" />
              </IconButton>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
