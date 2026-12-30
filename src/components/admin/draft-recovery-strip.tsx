"use client";

import { Download, Ellipsis } from "lucide-react";
import type { AdminLanguage } from "@/lib/admin-i18n/locale";
import { useAdminLanguage } from "./admin-language";
import { Menu, MenuItem } from "./admin-kit";
import { daysAgo, localeOf } from "./area/words";
import styles from "./draft-recovery-strip.module.css";

export type RecoveryKind =
  /** Newer than what is saved: goes on where it stopped. */
  | "restore"
  /** The draft was saved elsewhere since; both can be put together. */
  | "merge"
  /** Too old to be put together, only a file is left. */
  | "outdated";

/** "12:04", "gestern, 17:40", "12. Dezember, 09:14": the end of "Stand von …". */
function moment(savedAt: string, language: AdminLanguage, now: Date) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(localeOf(language), { timeZone: "Europe/Berlin", ...options }).format(new Date(savedAt));
  const time = format({ hour: "2-digit", minute: "2-digit" });
  const days = daysAgo(savedAt, now);
  return { days, time, day: format({ day: "numeric", month: "long" }) };
}

/**
 * Work that was never saved is still on this device: one line on the ground of the frame with the two things one can
 * do about it. The explanation and the file are in the menu.
 */
export function DraftRecoveryStrip({
  kind,
  savedAt,
  onContinue,
  onExport,
  onDiscard,
  now = new Date(),
}: {
  kind: RecoveryKind;
  savedAt: string;
  onContinue: () => void;
  onExport: () => void;
  onDiscard: () => void;
  now?: Date;
}) {
  const { t, language } = useAdminLanguage();
  const { days, time, day } = moment(savedAt, language, now);
  const newer = kind === "restore";
  return (
    <aside className={`cms-recovery ${styles.strip}`} data-recovery={kind} role="status">
      <p>
        {days <= 0
          ? newer
            ? t("Auf diesem Gerät liegt ein neuerer Stand von {p1} Uhr.", { p1: time })
            : t("Auf diesem Gerät liegen noch Änderungen von {p1} Uhr.", { p1: time })
          : days === 1
            ? newer
              ? t("Auf diesem Gerät liegt ein neuerer Stand von gestern, {p1} Uhr.", { p1: time })
              : t("Auf diesem Gerät liegen noch Änderungen von gestern, {p1} Uhr.", { p1: time })
            : newer
              ? t("Auf diesem Gerät liegt ein neuerer Stand vom {p1}, {p2} Uhr.", { p1: day, p2: time })
              : t("Auf diesem Gerät liegen noch Änderungen vom {p1}, {p2} Uhr.", { p1: day, p2: time })}
        {kind === "outdated" && " " + t("Sie passen nicht mehr zum gespeicherten Entwurf.")}
      </p>
      {kind === "outdated" ? (
        <button type="button" className={styles.main} onClick={onExport}>
          {t("Als Datei sichern")}
        </button>
      ) : (
        <button type="button" className={styles.main} onClick={onContinue}>
          {t("Weitermachen")}
        </button>
      )}
      <button type="button" className={styles.quiet} onClick={onDiscard}>
        {t("Verwerfen")}
      </button>
      <Menu
        label={t("Mehr zu diesem Stand")}
        className={styles.more}
        align="end"
        trigger={<Ellipsis size={20} aria-hidden="true" />}
      >
        <p className={styles.explain} role="presentation">
          {kind === "restore"
            ? t("Sie haben hier weitergearbeitet, ohne zu sichern. „Weitermachen“ holt diese Arbeit in den Editor.")
            : kind === "merge"
              ? t(
                  "Der Entwurf wurde seitdem an anderer Stelle gespeichert. Beim Weitermachen bleiben beide Stände erhalten; für Teile, die an beiden Stellen geändert wurden, wählen Sie danach eine Fassung.",
                )
              : t(
                  "Der Entwurf wurde seitdem an anderer Stelle gespeichert. Sichern Sie Ihre Änderungen als Datei, um nichts zu überschreiben.",
                )}
        </p>
        {kind !== "outdated" && (
          <MenuItem icon={Download} onSelect={onExport}>
            {t("Als Datei sichern")}
          </MenuItem>
        )}
      </Menu>
    </aside>
  );
}
