"use client";

import { useEffect, useId, useState } from "react";
import type { Appointment } from "@/lib/consultations/model";
import type { PlannerWorkspace } from "@/lib/social/publishing/model";
import { api } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import { daysAgo, localeOf } from "../area/words";
import styles from "./start.module.css";

type Entry = { id: string; at: string; title: string; detail: string; view: "appointments" | "planner" };

async function appointments(t: (message: string, values?: Record<string, string | number>) => string) {
  const { bookings } = await api<{ bookings: Appointment[] }>("/api/admin/consultations");
  return bookings
    .filter(booking => booking.status === "confirmed" && Date.parse(booking.slot.start) > Date.now())
    .map<Entry>(booking => ({
      id: booking.id,
      at: booking.slot.start,
      title: booking.name,
      detail: t("Gespräch, {p1} Minuten", { p1: booking.slot.minutes }),
      view: "appointments",
    }));
}
async function posts(t: (message: string) => string) {
  const { result } = await api<{ result: PlannerWorkspace }>("/api/admin/social/planner");
  return result.entries
    .filter(
      entry =>
        entry.scheduledAt &&
        Date.parse(entry.scheduledAt) > Date.now() &&
        !["cancelled", "published", "manual_completed"].includes(entry.status),
    )
    .map<Entry>(entry => ({
      id: entry.id,
      at: entry.scheduledAt!,
      title: entry.source.title || t("Beitrag"),
      detail: entry.targetLabel || t("Beitrag im Post-Planer"),
      view: "planner",
    }));
}

/** The next appointments and planned posts, only of the modules this website uses and only when there are any. */
export function ComingUpBlock({
  consultations,
  planner,
  onOpen,
}: {
  consultations: boolean;
  planner: boolean;
  onOpen: (view: "appointments" | "planner") => void;
}) {
  const { t, language } = useAdminLanguage();
  const [entries, setEntries] = useState<Entry[]>([]);
  const heading = useId();
  useEffect(() => {
    if (!consultations && !planner) return;
    let current = true;
    const timer = setTimeout(async () => {
      const lists = await Promise.allSettled([consultations ? appointments(t) : [], planner ? posts(t) : []]);
      if (!current) return;
      setEntries(
        lists
          .flatMap(list => (list.status === "fulfilled" ? list.value : []))
          .sort((a, b) => a.at.localeCompare(b.at))
          .slice(0, 3),
      );
    }, 700);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [consultations, planner, t]);
  if (!entries.length) return null;
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(localeOf(language), { timeZone: "Europe/Berlin", ...options }).format(new Date(value));
  const day = (value: string) => {
    const days = -daysAgo(value);
    if (days === 0) return t("Heute");
    if (days === 1) return t("Morgen");
    return format(value, days < 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
  };
  return (
    <section className={styles.block} aria-labelledby={heading}>
      <header className={styles.blockHead}>
        <h2 id={heading}>{t("Demnächst")}</h2>
      </header>
      <ul className={styles.rows}>
        {entries.map(entry => (
          <li key={entry.id}>
            <button type="button" className={styles.dateRow} onClick={() => onOpen(entry.view)}>
              <time dateTime={entry.at}>
                <strong>{day(entry.at)}</strong>
                {format(entry.at, { hour: "2-digit", minute: "2-digit" })}
              </time>
              <span>
                <strong>{entry.title}</strong>
                <small>{entry.detail}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
