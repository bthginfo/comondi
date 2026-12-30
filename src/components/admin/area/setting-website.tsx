"use client";

import { useEffect, useState } from "react";
import { openingHoursSpecification } from "@/components/structured-data";
import { DEFAULT_ADMIN_LANGUAGE } from "@/lib/admin-i18n/locale";
import type { MediaAsset, SiteConfig, SiteLanguage } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { StateLine } from "../admin-kit";
import { Button, Field, Input } from "../admin-ui";
import { reachField } from "../command/reach";
import type { MediaActions } from "../media-manager";
import { DefaultShareImageSetting } from "../share-fields";
import { Segments } from "./area";
import { FramePreview } from "./frame-preview";
import { HoursRows } from "./hours-rows";
import { Setting, SettingBlock, SharedLink } from "./setting-parts";
import { openingValue } from "./setting-values";
import styles from "./setting-parts.module.css";

/** Takes a value, or a change of the value that stands there now. */
export type FieldChange = <K extends keyof SiteConfig>(
  key: K,
  value: SiteConfig[K] | ((now: SiteConfig[K]) => SiteConfig[K]),
) => void;

const siteLanguages = [
  { value: "de", label: "Deutsch" },
  { value: "en", label: "English" },
] as const;

/** Name, address and language of the website, and what a link to it looks like. */
export function GeneralSettings({
  config,
  onChange,
  siteUrl,
  onSiteUrl,
  siteUrlError,
  media,
  onUpload,
}: {
  config: SiteConfig;
  onChange: FieldChange;
  siteUrl?: string;
  /** Without it the address is not shown: it belongs to the owner. */
  onSiteUrl?: (value: string) => void;
  siteUrlError?: string;
  media?: MediaAsset[];
  onUpload?: MediaActions["onUpload"];
}) {
  const { t, hasLanguagePreference, resetLanguage } = useAdminLanguage();
  return (
    <>
      <SettingBlock>
        <Setting id="name">
          <Field label={t("Name der Website")}>
            <Input value={config.name} onChange={event => onChange("name", event.target.value)} />
          </Field>
        </Setting>
        <Setting id="tagline">
          <Field label={t("Zusatzzeile")} hint={t("Steht je nach Design neben dem Namen und im Fußbereich.")}>
            <Input value={config.tagline} onChange={event => onChange("tagline", event.target.value)} />
          </Field>
        </Setting>
        <Setting id="legal-name">
          <Field
            label={t("Vollständiger Unternehmensname")}
            hint={t("Für Fußzeile, Newsletter und Belege, mit Rechtsform.")}
          >
            <Input value={config.legalName} onChange={event => onChange("legalName", event.target.value)} />
          </Field>
        </Setting>
        {onSiteUrl && (
          <Setting id="site-url">
            <Field
              label={t("Öffentliche Website-Adresse")}
              error={siteUrlError}
              hint={t(
                "Unter dieser Adresse finden Google und geteilte Links Ihre Website. Eintragen, sobald die Domain verbunden ist.",
              )}
            >
              <Input
                type="url"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                value={siteUrl ?? ""}
                placeholder="https://www.example.org"
                onChange={event => onSiteUrl(event.target.value)}
              />
            </Field>
          </Setting>
        )}
      </SettingBlock>
      {media && onUpload && (
        <SettingBlock
          id="share-image"
          title={t("Geteilte Links")}
          hint={t("So sieht es aus, wenn jemand Ihre Startseite in einem Chat oder Netzwerk verschickt.")}
        >
          <SharedLink config={config} siteUrl={siteUrl} />
          <DefaultShareImageSetting
            value={config.seo?.shareImage}
            onChange={shareImage => onChange("seo", shareImage ? { ...config.seo, shareImage } : undefined)}
            media={media}
            onUpload={onUpload}
          />
        </SettingBlock>
      )}
      <SettingBlock title={t("Sprache")}>
        <Setting id="website-language">
          <Choice
            label={t("Standardsprache der Website")}
            hint={t("Gilt für die Startseite nach der nächsten Veröffentlichung.")}
            value={config.defaultWebsiteLanguage ?? "en"}
            onChange={value => onChange("defaultWebsiteLanguage", value)}
          />
        </Setting>
        <Setting id="admin-language">
          <Choice
            label={t("Standardsprache des CMS")}
            hint={t("Gilt nach dem Speichern in Browsern ohne eigene Sprachauswahl.")}
            value={config.defaultAdminLanguage ?? DEFAULT_ADMIN_LANGUAGE}
            onChange={value => onChange("defaultAdminLanguage", value)}
          />
        </Setting>
        {hasLanguagePreference && (
          <div>
            <Button size="small" onClick={resetLanguage}>
              {t("CMS-Standardsprache für diesen Browser verwenden")}
            </Button>
          </div>
        )}
      </SettingBlock>
    </>
  );
}

function Choice({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: SiteLanguage;
  onChange: (value: SiteLanguage) => void;
}) {
  return (
    <div className={styles.choice}>
      <div>
        <span className="cms-label">{label}</span>
        <span className="cms-hint">{hint}</span>
      </div>
      <Segments label={label} value={value} options={siteLanguages} onChange={onChange} />
    </div>
  );
}

/** The fields below and where they stand at the end of every page of the website. */
const contactPlaces: Record<string, string> = {
  phone: "footer-contact",
  fax: "footer-contact",
  email: "footer-contact",
  address: "footer-address",
  city: "footer-address",
  hours: "footer-hours",
};
const contactFields: Record<string, string> = {
  "footer-contact": "phone",
  "footer-address": "address",
  "footer-hours": "hours",
};
const answering = Object.keys(contactFields);

/** The end of every page with the details in it. The place being written is marked, a press on it leads to its field. */
export function ContactPreview({ config }: { config: SiteConfig }) {
  const { t } = useAdminLanguage();
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const placeOf = (target: EventTarget | null) => {
      const field = target instanceof Element ? target.closest<HTMLElement>("[data-setting]")?.dataset.setting : "";
      return (field && contactPlaces[field]) || null;
    };
    const enter = (event: FocusEvent) => setActive(placeOf(event.target));
    const leave = (event: FocusEvent) => !event.relatedTarget && setActive(null);
    document.addEventListener("focusin", enter);
    document.addEventListener("focusout", leave);
    return () => {
      document.removeEventListener("focusin", enter);
      document.removeEventListener("focusout", leave);
    };
  }, []);
  return (
    <FramePreview
      part="footer"
      site={config}
      language="de"
      active={active}
      start="footer-address"
      only={answering}
      onPick={place => reachField({ id: contactFields[place], label: "" })}
      caption={t("So endet jede Seite Ihrer Website.")}
    />
  );
}

/** How people reach the business and when, read back in the words the website uses. */
export function ContactSettings({
  config,
  onChange,
  onRemoved,
}: {
  config: SiteConfig;
  onChange: FieldChange;
  /** A row of the hours is gone; the caller offers the way back. */
  onRemoved: (text: string, undo: () => void) => void;
}) {
  const { t, language } = useAdminLanguage();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const hours = config.openingHours;
  const today = openingValue(config, now, language);
  const readable = openingHoursSpecification(hours).length > 0;
  return (
    <>
      <SettingBlock>
        <div className={styles.pair}>
          <Setting id="phone">
            <Field label={t("Telefon")}>
              <Input
                type="tel"
                autoComplete="off"
                value={config.phone}
                onChange={event => onChange("phone", event.target.value)}
              />
            </Field>
          </Setting>
          <Setting id="fax">
            <Field label="Fax">
              <Input
                type="tel"
                autoComplete="off"
                value={config.fax}
                onChange={event => onChange("fax", event.target.value)}
              />
            </Field>
          </Setting>
        </div>
        <Setting id="email">
          <Field label={t("E-Mail")}>
            <Input
              type="email"
              autoComplete="off"
              value={config.email}
              onChange={event => onChange("email", event.target.value)}
            />
          </Field>
        </Setting>
        <Setting id="address">
          <Field label={t("Straße und Hausnummer")}>
            <Input value={config.address} onChange={event => onChange("address", event.target.value)} />
          </Field>
        </Setting>
        <div className={styles.pair} data-split="place" data-setting="city">
          <Field label={t("Postleitzahl")}>
            <Input
              inputMode="numeric"
              value={config.postalCode}
              onChange={event => onChange("postalCode", event.target.value)}
            />
          </Field>
          <Field label={t("Ort")}>
            <Input value={config.city} onChange={event => onChange("city", event.target.value)} />
          </Field>
        </div>
      </SettingBlock>
      <SettingBlock id="hours" title={t("Öffnungszeiten")}>
        <HoursRows
          label={t("Öffnungszeiten")}
          rows={hours}
          onChange={make => onChange("openingHours", make)}
          onRemoved={onRemoved}
        >
          {!hours.length && (
            <Button
              size="small"
              variant="quiet"
              onClick={() => onChange("openingHours", [{ day: t("Montag – Freitag"), hours: t("09:00–17:00 Uhr") }])}
            >
              {t("Montag bis Freitag, 9 bis 17 Uhr einsetzen")}
            </Button>
          )}
        </HoursRows>
        {hours.length > 0 && (
          <div className={styles.reading} role="status">
            {today ? (
              <>
                <StateLine tone={/^(heute|today) (bis|until)/.test(today) ? "online" : "idle"}>
                  {/^(heute|today) (bis|until)/.test(today)
                    ? t("Verstanden: geöffnet, {p1}.", { p1: today })
                    : t("Verstanden: gerade geschlossen, wieder {p1}.", { p1: today })}
                </StateLine>
                {!readable && (
                  <p>
                    {t(
                      "Für Google schreiben Sie die Tage bitte aus und die Zeiten mit Minuten: „Montag – Freitag“ und „09:00–17:00“.",
                    )}
                  </p>
                )}
              </>
            ) : (
              <p>
                {t(
                  "Ohne Tage und Uhrzeiten zeigt die Website die Zeilen genau so, wie sie hier stehen. Mit „Montag – Freitag“ und „09:00–17:00“ sagt sie auch, ob gerade geöffnet ist.",
                )}
              </p>
            )}
          </div>
        )}
      </SettingBlock>
    </>
  );
}
