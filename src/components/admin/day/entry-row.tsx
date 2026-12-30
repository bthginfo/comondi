"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { useAdminLanguage } from "../admin-language";
import { dayText } from "./clock";
import styles from "./entry-row.module.css";

/** The day as a calendar leaf: weekday above, a large number below. */
export function DayLeaf({ day, today }: { day: string; today: string }) {
  const { language, t } = useAdminLanguage();
  return (
    <span className={styles.leaf} data-today={day === today || undefined}>
      <small>{day === today ? t("Heute") : dayText(day, language, { weekday: "short" }).replace(".", "")}</small>
      <b>{Number(day.slice(8))}</b>
    </span>
  );
}

/** Day, time, who and what to do about it: one line on the desk, two on the phone. */
export function EntryRow({
  day,
  today,
  time,
  until,
  title,
  sign,
  sameDay,
  children,
  actions,
  ...props
}: Omit<HTMLAttributes<HTMLLIElement>, "title"> & {
  day: string;
  today: string;
  time: string;
  until?: string;
  title: ReactNode;
  /** A small picture before the name. */
  sign?: ReactNode;
  /** The row above has the same day: its leaf is not repeated. */
  sameDay?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li {...props} className={styles.row} data-same={sameDay || undefined}>
      <DayLeaf day={day} today={today} />
      <span className={styles.time}>
        <b>{time}</b>
        {until && <small>{until}</small>}
      </span>
      <div className={styles.who} data-sign={sign ? "" : undefined}>
        {sign}
        <div>
          <strong>{title}</strong>
          {children}
        </div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </li>
  );
}

export { styles as rowStyles };
