"use client";

import type { SiteSettings } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input } from "../admin-ui";
import { SettingBlock } from "./setting-parts";
import { localeOf } from "./words";
import styles from "./setting-parts.module.css";

const DAY = 86_400_000;

/** Where the data lies, how long messages are kept and how to take a copy along. */
export function DataSettings({
  settings,
  saved,
  onChange,
  error,
  onExport,
}: {
  settings: SiteSettings;
  saved: SiteSettings;
  onChange: (settings: SiteSettings) => void;
  error?: string;
  onExport?: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const days = settings.retentionDays;
  const valid = Number.isInteger(days) && days >= 7 && days <= 3650;
  const gone = new Intl.DateTimeFormat(localeOf(language), { dateStyle: "long", timeZone: "Europe/Berlin" }).format(
    new Date(Date.now() + (valid ? days : 0) * DAY),
  );
  const regions: Record<string, string> = { fra1: t("Frankfurt am Main") };
  return (
    <>
      <SettingBlock id="retention" title={t("Anfragen aufbewahren")}>
        <Field
          label={t("Dauer in Tagen")}
          error={error}
          hint={
            valid
              ? t("Eine Anfrage von heute wird am {p1} automatisch gelöscht.", { p1: gone })
              : t("Möglich sind 7 bis 3650 Tage.")
          }
        >
          <Input
            type="number"
            inputMode="numeric"
            min="7"
            max="3650"
            className={styles.number}
            value={Number.isFinite(days) && days ? days : ""}
            onChange={event => onChange({ ...settings, retentionDays: Number(event.target.value) })}
          />
        </Field>
      </SettingBlock>
      <SettingBlock id="storage" title={t("Speicherort")}>
        <dl className={styles.facts}>
          <div>
            <dt>{t("Datenbank")}</dt>
            <dd>{regions[saved.databaseRegion] ?? (saved.databaseRegion || t("Noch nicht verbunden"))}</dd>
          </div>
          <div>
            <dt>{t("Medienspeicher")}</dt>
            <dd>{regions[saved.storageRegion] ?? (saved.storageRegion || t("Noch nicht verbunden"))}</dd>
          </div>
        </dl>
      </SettingBlock>
      <SettingBlock
        id="export"
        title={t("Inhalte sichern")}
        hint={t(
          "Laden Sie Entwurf und veröffentlichte Inhalte als Datei herunter. Zugangsdaten und Anfragen sind in dieser Sicherung nicht enthalten.",
        )}
      >
        <div>
          {onExport ? (
            <Button onClick={onExport}>{t("Sicherung herunterladen")}</Button>
          ) : (
            <a href="/api/admin/export" className="cms-button cms-button--default" download>
              {t("Sicherung herunterladen")}
            </a>
          )}
        </div>
      </SettingBlock>
    </>
  );
}
