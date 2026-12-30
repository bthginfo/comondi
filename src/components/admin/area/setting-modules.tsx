"use client";

import type { ReactNode } from "react";
import {
  Box,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  ConciergeBell,
  FileSignature,
  Megaphone,
  PencilRuler,
  Presentation,
  ShoppingBag,
  Sparkles,
  Trophy,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { COACH_SPORTS, sportName, type CoachSport } from "@/lib/coach/sports";
import { emptyReservationSettings } from "@/lib/reservations/model";
import { emptyMenu } from "@/lib/restaurant-menu/model";
import type { SiteConfig, SiteModules } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Select, Toggle } from "../admin-ui";
import { SettingBlock } from "./setting-parts";
import { moduleOn, type SwitchableModule } from "./setting-values";
import styles from "./setting-parts.module.css";

const timeZones = ["Europe/Berlin", "Europe/Vienna", "Europe/Zurich", "Europe/Luxembourg", "Europe/London"];

/**
 * Everything the workspace can do beyond the website, as one list of switches. What is off is not lost: the area leaves
 * the menu and its data stays. A sentence below a switch says what happens once the change is saved.
 */
export function ModuleSettings({
  config,
  savedConfig,
  onConfigChange,
  onOpenCommerce,
}: {
  config: SiteConfig;
  savedConfig: SiteConfig;
  onConfigChange: (config: SiteConfig) => void;
  onOpenCommerce?: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const update = (modules: Partial<SiteModules>) =>
    onConfigChange({ ...config, modules: { ...config.modules, ...modules } });
  const menu = {
    on: t("Steht nach dem Sichern im Menü."),
    off: t("Verlässt nach dem Sichern das Menü. Ihre Daten bleiben."),
  };
  const site = {
    on: t("Nach dem Sichern im Menü, nach dem Veröffentlichen auf der Website."),
    off: t("Verlässt nach dem Veröffentlichen die Website. Ihre Daten bleiben."),
  };
  const row = (
    id: SwitchableModule,
    icon: LucideIcon,
    name: string,
    text: string,
    onChange: (enabled: boolean) => void,
    pending: { on: string; off: string },
    more?: ReactNode,
  ) => {
    const Icon = icon;
    const on = moduleOn(config, id);
    return (
      <li data-setting={id} data-module={id} data-on={on || undefined}>
        <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
        <Toggle label={name} hint={text} checked={on} onChange={onChange} />
        {on !== moduleOn(savedConfig, id) && (
          <p className={styles.pending} role="status">
            {on ? pending.on : pending.off}
          </p>
        )}
        {on && more && <div className={styles.switchMore}>{more}</div>}
      </li>
    );
  };
  const commerce = config.modules?.commerce;
  return (
    <>
      <SettingBlock title={t("Auf der Website")}>
        <ul className={styles.switches}>
          {row(
            "consultations",
            CalendarCheck,
            t("Terminbuchung"),
            t("Besucher buchen im Kontaktbereich ein freies Zeitfenster."),
            enabled => update({ consultations: { enabled } }),
            site,
          )}
          {row(
            "restaurantMenu",
            UtensilsCrossed,
            t("Speisen & Getränke"),
            t("Die Karte pflegen und auf der Website zeigen."),
            enabled => update({ restaurantMenu: { ...(config.modules?.restaurantMenu ?? emptyMenu), enabled } }),
            site,
          )}
          {row(
            "reservations",
            ConciergeBell,
            t("Reservierungen"),
            t("Gäste reservieren online einen Tisch. Tische und Zeiten legen Sie dort fest."),
            enabled =>
              update({
                reservations: { settings: emptyReservationSettings, ...config.modules?.reservations, enabled },
              }),
            site,
          )}
          {row(
            "scroll3d",
            Box,
            t("3D-Scroll-Stories"),
            t("Ein weiterer Abschnitt für Ihre Seiten: eine 3D-Szene, die sich beim Scrollen bewegt."),
            enabled => update({ scroll3d: { enabled } }),
            {
              on: t("Steht nach dem Sichern in der Abschnittsbibliothek."),
              off: t("Verlässt nach dem Sichern die Abschnittsbibliothek."),
            },
          )}
          <li data-setting="commerce" data-module="commerce" data-on={commerce ? "" : undefined}>
            <ShoppingBag size={20} strokeWidth={1.6} aria-hidden="true" />
            <div className={styles.switchRow}>
              <div>
                <strong>{t("Shop")}</strong>
                <p>
                  {commerce
                    ? commerce.enabled
                      ? t("Der Verkauf auf der Website ist eingeschaltet.")
                      : t("Vorbereitet. Den Verkauf schalten Sie im Shop ein.")
                    : t("Produkte, Downloads oder Leistungen auf der Website verkaufen.")}
                </p>
              </div>
              {commerce ? (
                onOpenCommerce && <Button onClick={onOpenCommerce}>{t("Shop öffnen")}</Button>
              ) : (
                <Button
                  onClick={() =>
                    update({ commerce: { enabled: false, currency: "EUR", shippingCents: 0, products: [] } })
                  }
                >
                  {t("Einrichten")}
                </Button>
              )}
            </div>
            {commerce && !savedConfig.modules?.commerce && (
              <p className={styles.pending} role="status">
                {menu.on}
              </p>
            )}
            {commerce && (
              <div className={styles.switchMore}>
                <Field
                  label={t("Zielgruppe für den Verkauf")}
                  hint={t(
                    "Für Verbrauchershops erscheint „Vertrag widerrufen“ im Fußbereich. Testen Sie die Eingangsbestätigung vor dem Start.",
                  )}
                >
                  <Select
                    value={commerce.consumerSales === undefined ? "" : commerce.consumerSales ? "consumer" : "business"}
                    onChange={event =>
                      update({
                        commerce: {
                          ...commerce,
                          consumerSales: event.target.value === "" ? undefined : event.target.value === "consumer",
                        },
                      })
                    }
                  >
                    <option value="">{t("Bitte wählen")}</option>
                    <option value="consumer">{t("Verbraucher (B2C)")}</option>
                    <option value="business">{t("Geschäftskunden (B2B)")}</option>
                  </Select>
                </Field>
              </div>
            )}
          </li>
        </ul>
      </SettingBlock>
      <SettingBlock title={t("Im Arbeitsalltag")}>
        <ul className={styles.switches}>
          {row(
            "proposals",
            FileSignature,
            t("Projektfreigaben"),
            t("Aus einer Anfrage ein Angebot oder einen Termin machen und zur Freigabe schicken."),
            enabled => update({ proposals: { enabled } }),
            {
              on: t("Nach dem Sichern an jeder Anfrage."),
              off: t("Offene Links bleiben bis zum Ablauf oder Zurückziehen erreichbar."),
            },
          )}
          {row(
            "clubManagement",
            Trophy,
            t("Vereinsverwaltung"),
            t("Teams, Mitglieder, Trainings und Spiele in einem geschützten Bereich."),
            enabled => update({ clubManagement: { ...config.modules?.clubManagement, enabled } }),
            menu,
            <Field
              label={t("Zeitzone für öffentliche Spieltermine")}
              hint={t("Ohne Angabe gilt Europe/Berlin.")}
              help="club-time-zone"
            >
              <Input
                value={config.modules?.clubManagement?.timeZone ?? ""}
                placeholder="Europe/Berlin"
                list="setting-time-zones"
                maxLength={100}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={event =>
                  update({
                    clubManagement: {
                      ...config.modules?.clubManagement,
                      enabled: true,
                      timeZone: event.target.value || undefined,
                    },
                  })
                }
              />
            </Field>,
          )}
          {row(
            "coachStudio",
            ClipboardList,
            t("Coach Studio"),
            t("Private Taktiktafel für Trainingspläne, Animation und Freigabelinks."),
            enabled => update({ coachStudio: { ...config.modules?.coachStudio, enabled } }),
            menu,
            <Field
              label={t("Sportart im Coach Studio")}
              hint={t(
                "Taktiken anderer Sportarten bleiben gespeichert und erscheinen wieder, sobald Sie zurückwechseln.",
              )}
            >
              <Select
                value={config.modules?.coachStudio?.sport ?? "rugby"}
                onChange={event => update({ coachStudio: { enabled: true, sport: event.target.value as CoachSport } })}
              >
                {COACH_SPORTS.map(sport => (
                  <option value={sport} key={sport}>
                    {sportName(sport, language)}
                  </option>
                ))}
              </Select>
            </Field>,
          )}
          {row(
            "aiAssistant",
            Sparkles,
            t("KI-Assistent"),
            t("Texte klarer formulieren und Ideen sammeln. Sie prüfen jeden Vorschlag, bevor er in den Entwurf kommt."),
            enabled => update({ aiAssistant: { enabled } }),
            {
              on: t(
                "Nach dem Sichern im Seiteneditor. Für echte Vorschläge braucht der Server einen eigenen KI-Anbieter.",
              ),
              off: t("Verlässt nach dem Sichern den Seiteneditor."),
            },
          )}
        </ul>
      </SettingBlock>
      <SettingBlock title={t("Gestalten und teilen")}>
        <ul className={styles.switches}>
          {row(
            "flyerStudio",
            PencilRuler,
            t("Design Studio"),
            t("Beiträge, Storys, Videos, Flyer und Plakate mit Ihren Farben, Schriften und Ihrem Logo."),
            enabled => update({ flyerStudio: { enabled } }),
            menu,
          )}
          {row(
            "presentationStudio",
            Presentation,
            t("Präsentationen"),
            t("Folien im Look Ihrer Website: gemeinsam bearbeiten, teilen, als PDF oder PowerPoint laden."),
            enabled => update({ presentationStudio: { enabled } }),
            menu,
          )}
          {row(
            "socialStudio",
            Megaphone,
            t("Social-Studio"),
            t("Beiträge und kurze Reels gestalten. Konten verbindet erst der Post-Planer."),
            enabled =>
              update({
                socialStudio: { enabled },
                // The planner works on the designs of the studio.
                ...(!enabled ? { socialPublishing: { enabled: false } } : {}),
              }),
            menu,
          )}
          {row(
            "socialPublishing",
            CalendarClock,
            t("Post-Planer"),
            t(
              "Beiträge planen und nach Ihrer Freigabe zum Termin veröffentlichen lassen. Schaltet das Social-Studio mit ein.",
            ),
            enabled =>
              update({
                ...(enabled ? { socialStudio: { enabled: true } } : {}),
                socialPublishing: { enabled },
              }),
            {
              on: t("Steht nach dem Sichern im Menü. Bis Konten verbunden sind, plant er nur."),
              off: t(
                "Nach dem Sichern verlieren bisherige Freigaben ihre Gültigkeit. Nach dem Einschalten muss jeder betroffene Beitrag erneut bestätigt werden.",
              ),
            },
          )}
        </ul>
      </SettingBlock>
      <datalist id="setting-time-zones">
        {timeZones.map(zone => (
          <option value={zone} key={zone} />
        ))}
      </datalist>
    </>
  );
}
