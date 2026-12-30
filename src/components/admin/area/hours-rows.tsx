"use client";

import { Plus, Trash2 } from "lucide-react";
import type { SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, IconButton, Input } from "../admin-ui";
import { insertedAt } from "./link-order";
import styles from "./setting-parts.module.css";

export type Hours = SiteConfig["openingHours"];

/** When the business is open, as pairs of days and times: for the website and once more for its English version. */
export function HoursRows({
  label,
  rows,
  onChange,
  onRemoved,
  children,
}: {
  label: string;
  rows: Hours;
  /** Gets the change instead of the result, so that nothing written meanwhile is lost. */
  onChange: (change: (rows: Hours) => Hours) => void;
  onRemoved: (text: string, undo: () => void) => void;
  children?: React.ReactNode;
}) {
  const { t } = useAdminLanguage();
  const write = (index: number, change: Partial<Hours[number]>) =>
    onChange(now => now.map((row, position) => (position === index ? { ...row, ...change } : row)));
  return (
    <>
      {rows.length > 0 && (
        <div className={styles.hours} role="group" aria-label={label}>
          {rows.map((row, index) => (
            <div className={styles.hoursRow} key={index}>
              <Input
                aria-label={t("Tag oder Zeitraum")}
                placeholder={t("Montag – Freitag")}
                value={row.day}
                onChange={event => write(index, { day: event.target.value })}
              />
              <Input
                aria-label={t("Öffnungszeiten")}
                placeholder={t("09:00–17:00 Uhr")}
                value={row.hours}
                onChange={event => write(index, { hours: event.target.value })}
              />
              <IconButton
                label={t("Öffnungszeit entfernen")}
                onClick={() => {
                  onChange(now => now.filter((_, position) => position !== index));
                  onRemoved(row.day ? t("„{p1}“ ist entfernt.", { p1: row.day }) : t("Die Zeile ist entfernt."), () =>
                    onChange(now => insertedAt(now, Math.min(index, now.length), row)),
                  );
                }}
              >
                <Trash2 size={17} strokeWidth={1.7} aria-hidden="true" />
              </IconButton>
            </div>
          ))}
        </div>
      )}
      <div className={styles.actions}>
        <Button
          size="small"
          disabled={rows.length >= 14}
          onClick={() => onChange(now => [...now, { day: "", hours: "" }])}
        >
          <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
          {t("Zeitraum hinzufügen")}
        </Button>
        {children}
      </div>
    </>
  );
}
