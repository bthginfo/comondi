"use client";

import { useRef, type ReactNode } from "react";
import { CalendarSearch, ChevronLeft, ChevronRight } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Button, IconButton } from "../admin-ui";
import { addDays, dayText } from "./clock";
import { weekText } from "./week-text";
import styles from "./week-strip.module.css";

export type StripDay = {
  /** The day in few words below its picture. */
  text: string;
  /** The same for screen readers, if the short one leaves something out. */
  spoken?: string;
  figure?: ReactNode;
  /** Nothing happens on this day. */
  quiet?: boolean;
};

/** Seven days from `first` on, each with a tiny picture of itself. One of them is open. */
export function WeekStrip({
  first,
  today,
  value,
  onChange,
  onTurn,
  dayOf,
  end,
}: {
  first: string;
  today: string;
  value: string | null;
  onChange: (day: string) => void;
  /** Another seven days; `day` is the first of them. */
  onTurn: (day: string) => void;
  dayOf: (day: string) => StripDay;
  end?: ReactNode;
}) {
  const { language, t } = useAdminLanguage();
  const strip = useRef<HTMLDivElement>(null);
  const days = Array.from({ length: 7 }, (_, index) => addDays(first, index));
  return (
    <section className={styles.week} aria-label={t("Tage")}>
      <header className={styles.head}>
        <h2>{weekText(first, language, t)}</h2>
        <span className={styles.turn}>
          <IconButton label={t("Sieben Tage zurück")} onClick={() => onTurn(addDays(first, -7))}>
            <ChevronLeft size={19} strokeWidth={1.8} aria-hidden="true" />
          </IconButton>
          <IconButton label={t("Sieben Tage weiter")} onClick={() => onTurn(addDays(first, 7))}>
            <ChevronRight size={19} strokeWidth={1.8} aria-hidden="true" />
          </IconButton>
          <span className={styles.jump}>
            <CalendarSearch size={18} strokeWidth={1.8} aria-hidden="true" />
            <input
              type="date"
              aria-label={t("Zu einem Tag springen")}
              title={t("Zu einem Tag springen")}
              value={value ?? first}
              onClick={event => event.currentTarget.showPicker?.()}
              onChange={event => event.target.value && onChange(event.target.value)}
            />
          </span>
          {first !== today && (
            <Button variant="quiet" onClick={() => onTurn(today)}>
              {t("Heute")}
            </Button>
          )}
        </span>
        {end && <span className={styles.end}>{end}</span>}
      </header>
      <div
        ref={strip}
        className={styles.days}
        role="group"
        aria-label={weekText(first, language, t)}
        onKeyDown={event => {
          const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          const buttons = [...(strip.current?.querySelectorAll("button") ?? [])];
          const next = buttons[buttons.indexOf(event.target as HTMLButtonElement) + step];
          if (!next) return;
          event.preventDefault();
          next.focus();
        }}
      >
        {days.map(day => {
          const { text, spoken, figure, quiet } = dayOf(day);
          const weekday = dayText(day, language, { weekday: "short" }).replace(".", "");
          return (
            <button
              key={day}
              type="button"
              aria-pressed={day === value}
              aria-label={`${dayText(day, language, { weekday: "long", day: "numeric", month: "long" })}. ${spoken ?? text}`}
              data-today={day === today || undefined}
              data-quiet={quiet || undefined}
              data-day={day}
              onClick={() => onChange(day)}
            >
              <span className={styles.date}>
                <b>{Number(day.slice(8))}</b>
                <span>{day === today ? t("Heute") : weekday}</span>
              </span>
              <span className={styles.figure} aria-hidden="true">
                {figure}
              </span>
              <small>{text}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
